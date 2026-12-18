import {
  rasadyarDataService,
  upsertCanonicalAlert,
} from '@/core/rasadyar-data';

import {
  openAnalysisWithEvidence,
} from '@/features/analysis/analysisBridge';


type NewsLike = {
  id?: unknown;
  title?: unknown;
  source?: unknown;
  link?: unknown;
  url?: unknown;
  pubDate?: unknown;
  threatLevel?: unknown;
  category?: unknown;
  countryCode?: unknown;
  description?: unknown;
};


const PANEL_ID =
  'strategic-posture';

const ACTIONS_ATTR =
  'data-rasadyar-posture-actions';


let installed =
  false;

let observer:
  MutationObserver | null =
    null;

let latestNewsProvider:
  (() => unknown[]) | null =
    null;

let ensureScheduled =
  false;


function normalizeText(
  value:
    unknown
): string {
  return String(
    value ?? ''
  )
    .replace(
      /\s+/g,
      ' '
    )
    .trim();
}


function hashText(
  value:
    string
): string {
  let hash =
    2166136261;

  for (
    let i = 0;
    i < value.length;
    i += 1
  ) {
    hash ^=
      value.charCodeAt(
        i
      );

    hash =
      Math.imul(
        hash,
        16777619
      );
  }

  return (
    hash >>> 0
  ).toString(36);
}


function getPanelRoot():
  HTMLElement | null {

  return document.querySelector<HTMLElement>(
    `[data-panel="${PANEL_ID}"]`
  );
}


function getSnapshot():
  string {

  const root =
    getPanelRoot();

  if (!root) {
    return '';
  }

  const clone =
    root.cloneNode(
      true
    ) as HTMLElement;

  clone
    .querySelector(
      `[${ACTIONS_ATTR}]`
    )
    ?.remove();

  const text =
    normalizeText(
      clone.textContent
    );

  return text.slice(
    0,
    7000
  );
}


function getLatestNews():
  NewsLike[] {

  try {
    const raw =
      latestNewsProvider?.();

    if (
      !Array.isArray(
        raw
      )
    ) {
      return [];
    }

    return raw
      .slice(
        0,
        20
      )
      .map(
        (
          item
        ) =>
          (
            item &&
            typeof item ===
              'object'
          )
            ? item as NewsLike
            : {}
      );

  } catch (
    error
  ) {
    console.warn(
      '[StrategicPostureActions] news provider failed',
      error
    );

    return [];
  }
}


function getTopNews():
  NewsLike[] {

  const rank:
    Record<
      string,
      number
    > = {
      critical: 5,
      high: 4,
      medium: 3,
      low: 2,
      info: 1,
    };

  return getLatestNews()
    .filter(
      (
        item
      ) =>
        normalizeText(
          item.title
        )
    )
    .sort(
      (
        a,
        b
      ) =>
        (
          rank[
            normalizeText(
              b.threatLevel
            ).toLowerCase()
          ] || 0
        ) -
        (
          rank[
            normalizeText(
              a.threatLevel
            ).toLowerCase()
          ] || 0
        )
    )
    .slice(
      0,
      8
    );
}


function getPriority(
  snapshot:
    string
):
  'critical' |
  'high' |
  'medium' |
  'low' {

  const value =
    snapshot.toLowerCase();

  if (
    value.includes(
      'critical'
    ) ||
    value.includes(
      'بحرانی'
    ) ||
    value.includes(
      'فوق بحرانی'
    )
  ) {
    return 'critical';
  }

  if (
    value.includes(
      'high'
    ) ||
    value.includes(
      'شدید'
    ) ||
    value.includes(
      'سطح بالا'
    )
  ) {
    return 'high';
  }

  if (
    value.includes(
      'low'
    ) ||
    value.includes(
      'پایین'
    )
  ) {
    return 'low';
  }

  return 'medium';
}


function createEvidence(
  snapshot:
    string
) {

  const now =
    new Date()
      .toISOString();

  const news =
    getTopNews();

  const newsSummary =
    news
      .map(
        (
          item,
          index
        ) =>
          `${index + 1}. ${
            normalizeText(
              item.title
            )
          }`
      )
      .join(
        '\n'
      );

  return {
    id:
      `posture-evidence-${
        hashText(
          snapshot ||
          now
        )
      }`,

    kind:
      'manual',

    title:
      'ارزیابی راهبردی هوش مصنوعی',

    source:
      'AI Strategic Posture',

    timestamp:
      now,

    summary:
      snapshot,

    description:
      [
        snapshot,
        newsSummary
          ? `\nاخبار و شواهد مرتبط:\n${newsSummary}`
          : '',
      ]
        .filter(
          Boolean
        )
        .join(
          '\n'
        ),

    metadata: {
      panelId:
        PANEL_ID,

      generatedFrom:
        'strategic-posture',

      newsCount:
        news.length,

      news:
        news.map(
          (
            item
          ) => ({
            title:
              normalizeText(
                item.title
              ),

            source:
              normalizeText(
                item.source
              ),

            url:
              normalizeText(
                item.link ||
                item.url
              ),

            threatLevel:
              normalizeText(
                item.threatLevel
              ),

            category:
              normalizeText(
                item.category
              ),

            countryCode:
              normalizeText(
                item.countryCode
              ),
          })
        ),
    },
  };
}


function setStatus(
  message:
    string,
  tone:
    'ok' |
    'error' |
    'info' =
      'info'
): void {

  const root =
    getPanelRoot();

  const el =
    root?.querySelector<HTMLElement>(
      '[data-posture-action-status]'
    );

  if (!el) {
    return;
  }

  el.textContent =
    message;

  el.style.color =
    tone === 'ok'
      ? '#86efac'
      : tone === 'error'
        ? '#fca5a5'
        : '#93c5fd';

  window.setTimeout(
    () => {
      if (
        el.isConnected &&
        el.textContent ===
          message
      ) {
        el.textContent =
          '';
      }
    },
    5000
  );
}


function revealMap():
  void {

  window.dispatchEvent(
    new CustomEvent(
      'wm:reveal-panel',
      {
        detail: {
          panelId:
            'map',
        },
      }
    )
  );

  window.setTimeout(
    () => {
      const map =
        document.querySelector<HTMLElement>(
          '[data-panel="map"]'
        );

      map?.scrollIntoView({
        behavior:
          'smooth',

        block:
          'center',
      });
    },
    150
  );

  setStatus(
    'نقشه عملیاتی نمایش داده شد.',
    'ok'
  );
}


function openDeepAnalysis():
  void {

  const snapshot =
    getSnapshot();

  if (!snapshot) {
    setStatus(
      'محتوای ارزیابی برای تحلیل یافت نشد.',
      'error'
    );

    return;
  }

  const evidence =
    createEvidence(
      snapshot
    );

  try {
    openAnalysisWithEvidence(
      evidence as never
    );

    window.setTimeout(
      () => {
        window.dispatchEvent(
          new CustomEvent(
            'rasadyar:open-analysis-center'
          )
        );
      },
      50
    );

    setStatus(
      'ارزیابی به مرکز تحلیل عمیق ارسال شد.',
      'ok'
    );

  } catch (
    error
  ) {
    console.error(
      '[StrategicPostureActions] deep analysis failed',
      error
    );

    setStatus(
      'ارسال به مرکز تحلیل ناموفق بود.',
      'error'
    );
  }
}


function readFallbackArray(
  key:
    string
): unknown[] {

  try {
    const raw =
      localStorage.getItem(
        key
      );

    if (!raw) {
      return [];
    }

    const parsed =
      JSON.parse(
        raw
      );

    return Array.isArray(
      parsed
    )
      ? parsed
      : [];

  } catch {
    return [];
  }
}


function writeFallbackArray(
  key:
    string,
  value:
    unknown[]
): void {

  localStorage.setItem(
    key,
    JSON.stringify(
      value
    )
  );
}


function createCase():
  void {

  const snapshot =
    getSnapshot();

  if (!snapshot) {
    setStatus(
      'محتوای ارزیابی برای ایجاد پرونده یافت نشد.',
      'error'
    );

    return;
  }

  const now =
    new Date()
      .toISOString();

  const evidence =
    createEvidence(
      snapshot
    );

  const id =
    `analysis-posture-${
      Date.now()
    }-${
      hashText(
        snapshot
      )
    }`;

  const analysis = {
    id,

    title:
      'پرونده ارزیابی راهبردی هوش مصنوعی',

    analysisType:
      'ارزیابی راهبردی',

    region:
      'سطح راهبردی',

    timeRange:
      'وضعیت جاری',

    domain:
      'پدافند غیرعامل',

    description:
      snapshot,

    findings:
      snapshot,

    probability:
      '',

    impact:
      '',

    confidence:
      'متوسط',

    likelyScenario:
      '',

    worstScenario:
      '',

    bestScenario:
      '',

    recommendations:
      '',

    status:
      'draft',

    createdAt:
      now,

    updatedAt:
      now,

    evidence: [
      evidence,
    ],
  };

  try {
    const service =
      (
        rasadyarDataService as unknown as {
          analysisCases?: {
            load?: <T>() => T[];
            save?: <T>(
              items:
                T[]
            ) => void;
          };
        }
      ).analysisCases;

    if (
      service?.load &&
      service?.save
    ) {
      const current =
        service.load<
          typeof analysis
        >();

      service.save(
        [
          analysis,
          ...current,
        ]
      );

    } else {
      const current =
        readFallbackArray(
          'rasadyar_analyses'
        );

      writeFallbackArray(
        'rasadyar_analyses',
        [
          analysis,
          ...current,
        ]
      );
    }

    window.dispatchEvent(
      new CustomEvent(
        'rasadyar:open-analysis-center'
      )
    );

    setStatus(
      'پرونده تحلیل ایجاد و به مرکز تحلیل ارسال شد.',
      'ok'
    );

  } catch (
    error
  ) {
    console.error(
      '[StrategicPostureActions] create case failed',
      error
    );

    setStatus(
      'ایجاد پرونده ناموفق بود.',
      'error'
    );
  }
}


function createAlert():
  void {

  const snapshot =
    getSnapshot();

  if (!snapshot) {
    setStatus(
      'محتوای ارزیابی برای ایجاد هشدار یافت نشد.',
      'error'
    );

    return;
  }

  const priority =
    getPriority(
      snapshot
    );

  const snapshotHash =
    hashText(
      snapshot
    );

  const result =
    upsertCanonicalAlert({
      id:
        `posture-manual-${snapshotHash}`,

      title:
        'هشدار از ارزیابی راهبردی هوش مصنوعی',

      summary:
        snapshot,

      alertType:
        'strategic_posture_manual',

      priority,

      timestamp:
        new Date(),

      countries:
        [],

      source:
        'ارزیابی راهبردی هوش مصنوعی',

      evidenceId:
        `posture-evidence-${snapshotHash}`,
    });

  if (!result.ok) {
    console.error(
      '[StrategicPostureActions] alert upsert failed',
      result.error
    );

    setStatus(
      'ثبت هشدار ناموفق بود.',
      'error'
    );

    return;
  }

  document.dispatchEvent(
    new CustomEvent(
      'wm:intelligence-updated'
    )
  );

  window.dispatchEvent(
    new CustomEvent(
      'rasadyar:open-alert-center'
    )
  );

  setStatus(
    `هشدار ${priority} در مرکز هشدارها ثبت شد.`,
    'ok'
  );
}


function addToReport():
  void {

  const snapshot =
    getSnapshot();

  if (!snapshot) {
    setStatus(
      'محتوای ارزیابی برای گزارش یافت نشد.',
      'error'
    );

    return;
  }

  const now =
    new Date()
      .toISOString();

  const evidence =
    createEvidence(
      snapshot
    );

  const report = {
    id:
      `report-posture-${
        Date.now()
      }`,

    title:
      'گزارش ارزیابی راهبردی هوش مصنوعی',

    summary:
      snapshot.slice(
        0,
        600
      ),

    content:
      snapshot,

    status:
      'draft',

    createdAt:
      now,

    updatedAt:
      now,

    evidence: [
      evidence,
    ],

    evidenceSnapshotAt:
      now,

    findings:
      snapshot,

    recommendations:
      '',
  };

  try {
    const service =
      (
        rasadyarDataService as unknown as {
          reports?: {
            load?: <T>() => T[];
            save?: <T>(
              items:
                T[]
            ) => void;
          };
        }
      ).reports;

    if (
      service?.load &&
      service?.save
    ) {
      const current =
        service.load<
          typeof report
        >();

      service.save(
        [
          report,
          ...current,
        ]
      );

    } else {
      const current =
        readFallbackArray(
          'rasadyar_reports'
        );

      writeFallbackArray(
        'rasadyar_reports',
        [
          report,
          ...current,
        ]
      );
    }

    window.dispatchEvent(
      new CustomEvent(
        'rasadyar:open-report-center'
      )
    );

    setStatus(
      'پیش‌نویس گزارش ایجاد شد.',
      'ok'
    );

  } catch (
    error
  ) {
    console.error(
      '[StrategicPostureActions] report creation failed',
      error
    );

    setStatus(
      'افزودن به گزارش ناموفق بود.',
      'error'
    );
  }
}


function makeButton(
  label:
    string,
  action:
    string,
  primary =
    false
):
  HTMLButtonElement {

  const button =
    document.createElement(
      'button'
    );

  button.type =
    'button';

  button.dataset.postureAction =
    action;

  button.textContent =
    label;

  button.style.cssText = `
    appearance: none;
    border: 1px solid ${
      primary
        ? 'rgba(59,130,246,.75)'
        : 'rgba(148,163,184,.30)'
    };
    border-radius: 7px;
    background: ${
      primary
        ? 'rgba(37,99,235,.22)'
        : 'rgba(15,23,42,.55)'
    };
    color: #e5e7eb;
    padding: 7px 9px;
    font-family: Tahoma, Arial, sans-serif;
    font-size: 11px;
    line-height: 1.5;
    cursor: pointer;
    transition: background .15s ease, border-color .15s ease;
    white-space: nowrap;
  `;

  button.addEventListener(
    'mouseenter',
    () => {
      button.style.background =
        primary
          ? 'rgba(37,99,235,.38)'
          : 'rgba(30,41,59,.85)';
    }
  );

  button.addEventListener(
    'mouseleave',
    () => {
      button.style.background =
        primary
          ? 'rgba(37,99,235,.22)'
          : 'rgba(15,23,42,.55)';
    }
  );

  return button;
}


function ensureToolbar():
  void {

  const root =
    getPanelRoot();

  if (!root) {
    return;
  }

  if (
    root.querySelector(
      `[${ACTIONS_ATTR}]`
    )
  ) {
    return;
  }

  const wrapper =
    document.createElement(
      'div'
    );

  wrapper.setAttribute(
    ACTIONS_ATTR,
    '1'
  );

  wrapper.dir =
    'rtl';

  wrapper.style.cssText = `
    border-top: 1px solid rgba(148,163,184,.18);
    margin: 8px 10px 10px;
    padding-top: 9px;
    font-family: Tahoma, Arial, sans-serif;
  `;

  const title =
    document.createElement(
      'div'
    );

  title.textContent =
    'عملیات روی ارزیابی';

  title.style.cssText = `
    color: #cbd5e1;
    font-size: 11px;
    font-weight: 700;
    margin-bottom: 7px;
  `;

  const actions =
    document.createElement(
      'div'
    );

  actions.style.cssText = `
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  `;

  actions.append(
    makeButton(
      'تحلیل عمیق',
      'deep-analysis',
      true
    ),

    makeButton(
      'نمایش روی نقشه',
      'map'
    ),

    makeButton(
      'ایجاد هشدار',
      'alert'
    ),

    makeButton(
      'ایجاد پرونده',
      'case'
    ),

    makeButton(
      'افزودن به گزارش',
      'report'
    )
  );

  const status =
    document.createElement(
      'div'
    );

  status.dataset.postureActionStatus =
    '1';

  status.style.cssText = `
    min-height: 17px;
    margin-top: 6px;
    font-size: 10px;
    line-height: 1.6;
  `;

  actions.addEventListener(
    'click',
    (
      event
    ) => {
      const target =
        (
          event.target as HTMLElement
        ).closest<HTMLButtonElement>(
          '[data-posture-action]'
        );

      if (!target) {
        return;
      }

      switch (
        target.dataset.postureAction
      ) {
        case 'deep-analysis':
          openDeepAnalysis();
          break;

        case 'map':
          revealMap();
          break;

        case 'alert':
          createAlert();
          break;

        case 'case':
          createCase();
          break;

        case 'report':
          addToReport();
          break;
      }
    }
  );

  wrapper.append(
    title,
    actions,
    status
  );

  root.appendChild(
    wrapper
  );
}


function scheduleEnsure():
  void {

  if (
    ensureScheduled
  ) {
    return;
  }

  ensureScheduled =
    true;

  window.requestAnimationFrame(
    () => {
      ensureScheduled =
        false;

      ensureToolbar();
    }
  );
}


export function installStrategicPostureOperationalActions(
  getLatestNews?:
    () => unknown[]
):
  void {

  latestNewsProvider =
    getLatestNews ||
    latestNewsProvider;

  if (
    installed
  ) {
    scheduleEnsure();
    return;
  }

  installed =
    true;

  scheduleEnsure();

  observer =
    new MutationObserver(
      () => {
        scheduleEnsure();
      }
    );

  observer.observe(
    document.body,
    {
      childList:
        true,

      subtree:
        true,
    }
  );

  console.log(
    '[StrategicPostureActions] operational actions installed'
  );
}
