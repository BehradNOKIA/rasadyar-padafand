import * as d3 from 'd3';
import { Panel } from './Panel';
import { fetchServerInsights, getServerInsights, type ServerInsights } from '@/services/insights-loader';
import { escapeHtml, sanitizeUrl, unsafeRawHtml } from '@/utils/sanitize';
import type { ClusteredEvent } from '@/types';
import { getCurrentLanguageTag } from '@/services/i18n';
import { translateText } from '@/services/summarization';
import {
  THREAT_LEVELS,
  THREAT_LEVEL_COLORS,
  buildThreatTimelineState,
  countHighSeverityDays,
  describeThreatTimelineTrend,
  normalizeClusterStories,
  normalizeServerInsightStories,
  type ThreatTimelineDay,
  type ThreatTimelineGroup,
  type ThreatTimelineItem,
  type ThreatTimelineState,
  type TimelineThreatLevel,
} from './threat-timeline-utils';


const THREAT_TIMELINE_TRANSLATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const THREAT_TIMELINE_TRANSLATION_PENDING =
  new Map<string, Promise<string | null>>();

function hashThreatTimelineText(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

async function translateThreatTimelineTitleCached(
  text: string,
): Promise<string | null> {
  const original = text.trim();
  if (!original) return null;

  const key =
    `wm-threat-timeline-fa-v1:${hashThreatTimelineText(original)}`;

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const cached = JSON.parse(raw) as {
        translated?: unknown;
        timestamp?: unknown;
      };

      if (
        typeof cached.translated === 'string' &&
        cached.translated.trim() &&
        /[\u0600-\u06FF]/.test(cached.translated) &&
        typeof cached.timestamp === 'number' &&
        Date.now() - cached.timestamp >= 0 &&
        Date.now() - cached.timestamp <
          THREAT_TIMELINE_TRANSLATION_TTL_MS
      ) {
        return cached.translated;
      }

      localStorage.removeItem(key);
    }
  } catch {
    // ترجمه حتی در صورت غیرفعال بودن حافظه مرورگر ادامه می‌یابد.
  }

  const existing = THREAT_TIMELINE_TRANSLATION_PENDING.get(key);
  if (existing) return existing;

  const request = translateText(original, 'fa')
    .then((result) => {
      const translated = typeof result === 'string' ? result.trim() : '';

      // ترجمه خالی یا خروجی‌ای که همچنان کاملاً لاتین است پذیرفته نمی‌شود.
      if (!translated || !/[\u0600-\u06FF]/.test(translated)) {
        return null;
      }

      try {
        localStorage.setItem(
          key,
          JSON.stringify({
            translated,
            timestamp: Date.now(),
          }),
        );
      } catch {
        // شکست ذخیره‌سازی نباید نتیجه ترجمه را از بین ببرد.
      }

      return translated;
    })
    .catch((error) => {
      console.warn(
        '[ThreatTimeline] Persian title translation failed',
        error,
      );
      return null;
    });

  THREAT_TIMELINE_TRANSLATION_PENDING.set(key, request);

  try {
    return await request;
  } finally {
    if (THREAT_TIMELINE_TRANSLATION_PENDING.get(key) === request) {
      THREAT_TIMELINE_TRANSLATION_PENDING.delete(key);
    }
  }
}

const STACK_LEVELS = [...THREAT_LEVELS].reverse() as TimelineThreatLevel[];

interface StackRow {
  key: string;
  label: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
}

export class ThreatTimelinePanel extends Panel {
  private lastClusters: ClusteredEvent[] = [];

  constructor() {
    super({
      id: 'threat-timeline',
      title: 'خط زمانی تهدید',
      showCount: false,
      infoTooltip: 'توزیع هفت‌روزه سطوح تهدید بر اساس تحلیل‌های اطلاعاتی.',
      defaultRowSpan: 2,
    });

    this.renderEmpty('در انتظار دریافت داده‌های تحلیل اطلاعاتی هستیم.');
  }

  public async refresh(fallbackClusters?: ClusteredEvent[]): Promise<void> {
    if (fallbackClusters) {
      this.lastClusters = fallbackClusters;
    }

    try {
      const serverInsights = getServerInsights() ?? await fetchServerInsights();
      if (serverInsights) {
        this.updateFromServerInsights(serverInsights);
        return;
      }
    } catch (err) {
      console.warn('[ThreatTimeline] insight refresh failed, falling back to clusters:', err);
    }

    this.updateFromClusters(this.lastClusters, 'degraded', 'تصویر لحظه‌ای تحلیل‌های سرور در دسترس نیست');
  }

  public updateFromServerInsights(insights: ServerInsights): void {
    const items = normalizeServerInsightStories(insights);
    const state = buildThreatTimelineState(items, {
      status: insights.status,
      statusMessage: insights.status === 'degraded' ? 'کیفیت تصویر لحظه‌ای تحلیل‌های سرور کاهش یافته است' : '',
    });
    this.renderState(state, 'نمای کلی تحلیل‌های اطلاعاتی');
  }

  public updateFromClusters(
    clusters: ClusteredEvent[],
    status: 'ok' | 'degraded' = 'ok',
    statusMessage = '',
  ): void {
    this.lastClusters = clusters;
    const items = normalizeClusterStories(clusters);
    const state = buildThreatTimelineState(items, { status, statusMessage });
    this.renderState(state, status === 'ok' ? 'خوشه‌های زنده' : 'خوشه‌های جایگزین');
  }

  private renderState(state: ThreatTimelineState, sourceLabel: string): void {
    this.setCount(state.items.length);
    if (!state.hasData) {
      const message = state.status === 'degraded'
        ? 'داده‌ای درباره سطوح تهدید در تصویر لحظه‌ای اطلاعاتی موجود نیست.'
        : 'در هفت روز گذشته داده‌ای درباره سطوح تهدید ثبت نشده است.';
      this.renderEmpty(message, state.degradedReasons);
      return;
    }

    const highSeverityCount = state.totals.critical + state.totals.high;
    const highSeverityDays = countHighSeverityDays(state);
    const trend = this.localizeTrend(describeThreatTimelineTrend(state.days), state.days);
    const total = state.items.length;
    const chart = this.renderChart(state.days);
    const groups = this.renderGroups(state.groups);
    const degradation = state.degradedReasons.length > 0
      ? `<div class="threat-timeline-note">${escapeHtml(state.degradedReasons.map(reason => this.localizeStatusReason(reason)).join(' | '))}</div>`
      : '';

    this.setDataBadge(state.status === 'ok' ? 'live' : 'cached', state.status === 'ok' ? sourceLabel : 'داده‌های ناقص');
    this.setSafeContent(unsafeRawHtml(`
      <div class="threat-timeline-panel">
        <div class="threat-timeline-summary">
          <div class="threat-timeline-stat">
            <span class="threat-timeline-stat-value">${this.formatNumber(highSeverityCount)}</span>
            <span class="threat-timeline-stat-label">تهدیدهای بحرانی و شدید</span>
          </div>
          <div class="threat-timeline-stat">
            <span class="threat-timeline-stat-value">${this.formatNumber(highSeverityDays)}</span>
            <span class="threat-timeline-stat-label">روزهای دارای تهدید</span>
          </div>
          <div class="threat-timeline-trend ${trend.className}">
            <span class="threat-timeline-trend-label">${escapeHtml(trend.label)}</span>
            <span class="threat-timeline-trend-copy">${escapeHtml(trend.copy)}</span>
          </div>
        </div>
        ${chart}
        <div class="threat-timeline-legend">${THREAT_LEVELS.map(level => `
          <span class="threat-timeline-legend-item">
            <span class="threat-timeline-swatch" style="background:${THREAT_LEVEL_COLORS[level]}"></span>
            ${this.getThreatLevelLabel(level)} <strong>${this.formatNumber(state.totals[level])}</strong>
          </span>
        `).join('')}</div>
        <div class="threat-timeline-groups" aria-label="هشدارهای جاری تهدید به تفکیک سطح">
          ${groups}
        </div>
        <div class="threat-timeline-footer">${this.formatNumber(total)} مورد اطلاعاتی از ${escapeHtml(sourceLabel)}</div>
        ${degradation}
      </div>
      ${this.renderStyles()}
    `, 'legacy Panel.setContent() migration'), () => {
      void this.translateRenderedTitles();
    });
  }

  private renderEmpty(message: string, reasons: string[] = []): void {
    this.setCount(0);
    this.setDataBadge('unavailable');
    const reasonHtml = reasons.length > 0
      ? `<div class="threat-timeline-note">${escapeHtml(reasons.map(reason => this.localizeStatusReason(reason)).join(' | '))}</div>`
      : '';
    this.setSafeContent(unsafeRawHtml(`
      <div class="threat-timeline-panel">
        <div class="threat-timeline-empty">
          <div class="threat-timeline-empty-title">${escapeHtml(message)}</div>
          <div class="threat-timeline-empty-copy">با دریافت داده‌های زمان‌دار سطوح تهدید، اطلاعات این بخش نمایش داده می‌شود.</div>
        </div>
        ${reasonHtml}
      </div>
      ${this.renderStyles()}
    `, 'legacy Panel.setContent() migration'));
  }

  private renderChart(days: ThreatTimelineDay[]): string {
    const width = 360;
    const height = 150;
    const margin = { top: 12, right: 10, bottom: 28, left: 24 };
    const rows: StackRow[] = days.map(day => ({
      key: day.key,
      label: day.label,
      critical: day.counts.critical,
      high: day.counts.high,
      medium: day.counts.medium,
      low: day.counts.low,
      info: day.counts.info,
    }));
    const maxTotal = Math.max(1, d3.max(days, day => day.total) ?? 1);
    const x = d3.scaleBand<string>()
      .domain(days.map(day => day.key))
      .range([margin.left, width - margin.right])
      .padding(0.24);
    const y = d3.scaleLinear()
      .domain([0, maxTotal])
      .nice()
      .range([height - margin.bottom, margin.top]);
    const layers = d3.stack<StackRow, TimelineThreatLevel>()
      .keys(STACK_LEVELS)(rows);
    const gridY = y(maxTotal);

    const bars = layers.map(layer => {
      const level = layer.key as TimelineThreatLevel;
      return layer.map((segment, index) => {
        const day = days[index];
        if (!day) return '';
        const xPos = x(day.key);
        if (xPos === undefined) return '';
        const yTop = y(segment[1]);
        const yBottom = y(segment[0]);
        const barHeight = Math.max(0, yBottom - yTop);
        if (barHeight <= 0) return '';
        return `<rect x="${xPos.toFixed(1)}" y="${yTop.toFixed(1)}" width="${x.bandwidth().toFixed(1)}" height="${barHeight.toFixed(1)}" rx="2" fill="${THREAT_LEVEL_COLORS[level]}">
          <title>${escapeHtml(this.formatChartDate(day))} ${this.getThreatLevelLabel(level)}: ${this.formatNumber(day.counts[level])}</title>
        </rect>`;
      }).join('');
    }).join('');

    const labels = days.map(day => {
      const xPos = x(day.key);
      if (xPos === undefined) return '';
      const centerX = (xPos + x.bandwidth() / 2).toFixed(1);
      const [month, dayNumber] = this.getChartDateParts(day);
      return `<text x="${centerX}" y="${height - 16}" text-anchor="middle">
        <tspan x="${centerX}" dy="0">${escapeHtml(month)}</tspan>
        <tspan x="${centerX}" dy="10">${escapeHtml(dayNumber)}</tspan>
      </text>`;
    }).join('');

    return `
      <div class="threat-timeline-chart-wrap">
        <svg class="threat-timeline-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="توزیع هفت‌روزه سطوح تهدید">
          <line x1="${margin.left}" x2="${width - margin.right}" y1="${gridY.toFixed(1)}" y2="${gridY.toFixed(1)}" class="threat-timeline-grid" />
          <line x1="${margin.left}" x2="${width - margin.right}" y1="${(height - margin.bottom).toFixed(1)}" y2="${(height - margin.bottom).toFixed(1)}" class="threat-timeline-axis" />
          ${bars}
          <g class="threat-timeline-labels">${labels}</g>
        </svg>
      </div>
    `;
  }

  private renderGroups(groups: ThreatTimelineGroup[]): string {
    if (groups.length === 0) {
      return '<div class="threat-timeline-empty-inline">در بازه زمانی فعلی هشداری برای نمایش وجود ندارد.</div>';
    }
    return groups.map(group => `
      <section class="threat-timeline-group threat-${group.level}">
        <div class="threat-timeline-group-header">
          <span class="threat-timeline-group-name">${escapeHtml(this.getThreatLevelLabel(group.level))}</span>
          <span class="threat-timeline-group-count">${this.formatNumber(group.count)}</span>
        </div>
        ${group.items.map(item => this.renderItem(item)).join('')}
      </section>
    `).join('');
  }

  private renderItem(item: ThreatTimelineItem): string {
    const titleCodePoints = Array.from(item.title);
    const title = escapeHtml(titleCodePoints.length > 94 ? `${titleCodePoints.slice(0, 91).join('')}...` : item.title);
    const href = sanitizeUrl(item.sourceUrl);
    const titleHtml = href
      ? `<a href="${href}" target="_blank" rel="noopener" class="threat-timeline-item-title">${title}</a>`
      : `<span class="threat-timeline-item-title">${title}</span>`;
    const source = escapeHtml(this.localizeProvenance(item.provenance || item.source || 'News Digest'));
    const age = this.formatAge(item.timestampMs);
    const sourceCount = item.sourceCount > 1 ? `<span class="threat-timeline-source-count">${this.formatNumber(item.sourceCount)} منبع</span>` : '';
    return `
      <article class="threat-timeline-item">
        ${titleHtml}
        <div class="threat-timeline-item-meta">
          <span class="threat-timeline-source">${source}</span>
          ${sourceCount}
          <span>${escapeHtml(age)}</span>
        </div>
      </article>
    `;
  }

  private formatAge(timestampMs: number): string {
    const diffMs = Math.max(0, Date.now() - timestampMs);
    const hours = Math.floor(diffMs / (60 * 60 * 1000));
    if (hours < 1) return 'همین حالا';
    if (hours < 24) return `${this.formatNumber(hours)} ساعت پیش`;
    const days = Math.floor(hours / 24);
    return `${this.formatNumber(days)} روز پیش`;
  }


  private translatingTitles = false;

  private formatNumber(value: number): string {
    return value.toLocaleString('fa-IR');
  }

  private getThreatLevelLabel(level: TimelineThreatLevel): string {
    const labels: Record<TimelineThreatLevel, string> = {
      critical: 'بحرانی',
      high: 'زیاد',
      medium: 'متوسط',
      low: 'کم',
      info: 'اطلاعاتی',
    };
    return labels[level] ?? String(level);
  }

  private localizeTrend(
    trend: ReturnType<typeof describeThreatTimelineTrend>,
    days: ThreatTimelineDay[],
  ) {
    const countHigh = (items: ThreatTimelineDay[]) =>
      items.reduce(
        (sum, day) => sum + day.counts.critical + day.counts.high,
        0,
      );

    const earlier = countHigh(days.slice(0, 3));
    const recent = countHigh(days.slice(-3));

    const labels: Record<string, string> = {
      quiet: 'آرام',
      worsening: 'رو به وخامت',
      easing: 'رو به بهبود',
      noisy: 'نوسانی',
    };

    const copy = trend.className === 'quiet'
      ? 'در سه روز نخست و سه روز اخیر تهدید بحرانی یا شدید ثبت نشده است.'
      : `سه روز اخیر: ${this.formatNumber(recent)} مورد؛ سه روز پیش از آن: ${this.formatNumber(earlier)} مورد`;

    return {
      ...trend,
      label: labels[trend.className] ?? 'وضعیت تهدید',
      copy,
    };
  }

  private localizeProvenance(value: string): string {
    const known: Record<string, string> = {
      'keyword fallback': 'جایگزینی بر پایه کلیدواژه',
      'news digest': 'خلاصه اخبار',
      'cluster fallback': 'خوشه‌های جایگزین',
      'live clusters': 'خوشه‌های زنده',
      'insights snapshot': 'نمای کلی تحلیل‌های اطلاعاتی',
    };

    return known[value.trim().toLowerCase()] ?? value;
  }

  private localizeStatusReason(reason: string): string {
    const known: Record<string, string> = {
      'Server insight snapshot unavailable':
        'تصویر لحظه‌ای تحلیل‌های سرور در دسترس نیست',
      'Server insight snapshot degraded':
        'کیفیت تصویر لحظه‌ای تحلیل‌های سرور کاهش یافته است',
    };

    return known[reason] ?? reason;
  }

  private getChartDateParts(day: ThreatTimelineDay): [string, string] {
    const date = new Date(`${day.key}T00:00:00Z`);

    if (!Number.isNaN(date.getTime())) {
      const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).formatToParts(date);

      return [
        parts.find(part => part.type === 'month')?.value ?? '',
        parts.find(part => part.type === 'day')?.value ?? '',
      ];
    }

    const [month = '', dayNumber = ''] = day.label.split(' ');
    const months: Record<string, string> = {
      Jan: 'ژانویه', Feb: 'فوریه', Mar: 'مارس', Apr: 'آوریل',
      May: 'مه', Jun: 'ژوئن', Jul: 'ژوئیه', Aug: 'اوت',
      Sep: 'سپتامبر', Oct: 'اکتبر', Nov: 'نوامبر', Dec: 'دسامبر',
    };

    const persianDay = dayNumber.replace(
      /\d/g,
      digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)] ?? digit,
    );

    return [months[month] ?? month, persianDay];
  }

  private formatChartDate(day: ThreatTimelineDay): string {
    return this.getChartDateParts(day).join(' ');
  }

  private async translateRenderedTitles(): Promise<void> {
    const language = getCurrentLanguageTag().split('-')[0]?.toLowerCase();
    if (language !== 'fa' || this.translatingTitles) return;

    this.translatingTitles = true;

    try {
      const titles = Array.from(
        this.content.querySelectorAll<HTMLElement>(
          '.threat-timeline-item-title',
        ),
      );

      let processed = 0;

      for (const element of titles) {
        if (processed >= 6) break;
        if (!element.isConnected || element.dataset.translationState) continue;

        const original = (
          element.dataset.originalText || element.textContent || ''
        ).trim();

        if (!original) {
          element.dataset.translationState = 'done';
          continue;
        }

        // عنوان فارسی را دوباره ترجمه نکن.
        if (/[\u0600-\u06FF]/.test(original)) {
          element.dataset.translationState = 'done';
          continue;
        }

        element.dataset.translationState = 'translating';
        processed++;

        const translated = await translateThreatTimelineTitleCached(original);

        // ممکن است پنل هنگام دریافت پاسخ دوباره رسم شده باشد.
        if (!element.isConnected) continue;

        if (translated) {
          element.dataset.originalText = original;
          element.dataset.translatedText = translated;
          element.dataset.translationState = 'done';
          element.textContent = translated;
          element.title = original;
        } else {
          element.dataset.translationState = 'failed';
          element.title = original;
        }
      }
    } finally {
      this.translatingTitles = false;

      // هر بار حداکثر شش عنوان ترجمه می‌شود تا درخواست‌ها کنترل شوند.
      const hasUnprocessed = Array.from(
        this.content.querySelectorAll<HTMLElement>(
          '.threat-timeline-item-title',
        ),
      ).some(element => !element.dataset.translationState);

      if (hasUnprocessed) {
        window.setTimeout(() => {
          void this.translateRenderedTitles();
        }, 350);
      }
    }
  }

  private renderStyles(): string {
    return `
      <style>
        .threat-timeline-panel { display: grid; gap: 10px; }
        .threat-timeline-summary { display: grid; grid-template-columns: 76px 76px 1fr; gap: 8px; align-items: stretch; }
        .threat-timeline-stat, .threat-timeline-trend { border: 1px solid var(--border-color); background: var(--bg-secondary); border-radius: 8px; padding: 8px; min-width: 0; }
        .threat-timeline-stat-value { display: block; font-size: calc(20px * var(--wm-panel-effective-scale, 1)); line-height: 1; font-weight: 700; color: var(--text-primary); }
        .threat-timeline-stat-label, .threat-timeline-trend-copy, .threat-timeline-footer, .threat-timeline-note { display: block; font-size: calc(11px * var(--wm-panel-effective-scale, 1)); color: var(--text-secondary); margin-top: 4px; }
        .threat-timeline-trend { border-left: 3px solid var(--accent-color); }
        .threat-timeline-trend.worsening { border-left-color: #ef4444; }
        .threat-timeline-trend.easing { border-left-color: #38bdf8; }
        .threat-timeline-trend-label { display: block; color: var(--text-primary); font-size: calc(13px * var(--wm-panel-effective-scale, 1)); font-weight: 700; }
        .threat-timeline-chart-wrap { border: 1px solid var(--border-color); border-radius: 8px; background: rgba(15, 23, 42, 0.18); padding: 6px; }
        .threat-timeline-chart { width: 100%; height: 150px; display: block; overflow: visible; }
        .threat-timeline-grid { stroke: var(--border-color); stroke-dasharray: 3 3; opacity: 0.7; }
        .threat-timeline-axis { stroke: var(--border-color); }
        .threat-timeline-labels text { fill: var(--text-secondary); font-size: calc(9px * var(--wm-panel-effective-scale, 1)); }
        .threat-timeline-legend { display: flex; flex-wrap: wrap; gap: 6px; }
        .threat-timeline-legend-item { display: inline-flex; align-items: center; gap: 4px; font-size: calc(11px * var(--wm-panel-effective-scale, 1)); color: var(--text-secondary); }
        .threat-timeline-swatch { width: 8px; height: 8px; border-radius: 999px; }
        .threat-timeline-groups { display: grid; gap: 8px; }
        .threat-timeline-group { border: 1px solid var(--border-color); border-radius: 8px; overflow: hidden; background: var(--bg-secondary); }
        .threat-timeline-group-header { display: flex; align-items: center; justify-content: space-between; padding: 7px 9px; border-bottom: 1px solid var(--border-color); }
        .threat-timeline-group-name { font-size: calc(12px * var(--wm-panel-effective-scale, 1)); font-weight: 700; color: var(--text-primary); text-transform: uppercase; letter-spacing: 0; }
        .threat-timeline-group-count { font-size: calc(11px * var(--wm-panel-effective-scale, 1)); color: var(--text-secondary); }
        .threat-timeline-item { padding: 8px 9px; display: grid; gap: 4px; }
        .threat-timeline-item + .threat-timeline-item { border-top: 1px solid var(--border-color); }
        .threat-timeline-item-title { color: var(--text-primary); font-size: calc(12px * var(--wm-panel-effective-scale, 1)); line-height: 1.35; text-decoration: none; }
        a.threat-timeline-item-title:hover { color: var(--accent-color); }
        .threat-timeline-item-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; color: var(--text-secondary); font-size: calc(10px * var(--wm-panel-effective-scale, 1)); }
        .threat-timeline-source, .threat-timeline-source-count { border: 1px solid var(--border-color); border-radius: 999px; padding: 1px 6px; color: var(--text-secondary); }
        .threat-critical .threat-timeline-group-header { border-left: 3px solid #ef4444; }
        .threat-high .threat-timeline-group-header { border-left: 3px solid #f97316; }
        .threat-medium .threat-timeline-group-header { border-left: 3px solid #eab308; }
        .threat-low .threat-timeline-group-header { border-left: 3px solid #38bdf8; }
        .threat-info .threat-timeline-group-header { border-left: 3px solid #94a3b8; }
        .threat-timeline-empty, .threat-timeline-empty-inline { border: 1px dashed var(--border-color); border-radius: 8px; padding: 14px; color: var(--text-secondary); background: var(--bg-secondary); }
        .threat-timeline-empty-title { color: var(--text-primary); font-size: calc(13px * var(--wm-panel-effective-scale, 1)); font-weight: 700; }
        .threat-timeline-empty-copy { margin-top: 5px; font-size: calc(12px * var(--wm-panel-effective-scale, 1)); line-height: 1.4; color: var(--text-secondary); }
        @media (max-width: 520px) {
          .threat-timeline-summary { grid-template-columns: 1fr 1fr; }
          .threat-timeline-trend { grid-column: 1 / -1; }
        }
      </style>
    `;
  }
}
