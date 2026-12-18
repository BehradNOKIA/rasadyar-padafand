import {
  assessStrategicSituation,
  getStrategicAssessmentHistory,
  type StrategicAssessment,
} from '@/services/strategic-assessment-engine';


const PANEL_ID =
  'strategic-posture';


const ROOT_ATTR =
  'data-rasadyar-strategic-assessment-v1';


const REFRESH_MS =
  10 * 60 * 1000;


let installed =
  false;


let running =
  false;


let latest:
  StrategicAssessment | null =
    null;


let newsProvider:
  (() => unknown[]) | null =
    null;


let observer:
  MutationObserver | null =
    null;


let eventTimer:
  ReturnType<
    typeof setTimeout
  > | null =
    null;


/* =========================================================
   DOM helpers
========================================================= */

function panel():
  HTMLElement | null {

  return document
    .querySelector<HTMLElement>(
      `[data-panel="${PANEL_ID}"]`
    );
}


function createElement(
  tag:
    string,
  value?:
    string
): HTMLElement {

  const element =
    document.createElement(
      tag
    );

  if (
    value !==
    undefined
  ) {
    element.textContent =
      value;
  }

  return element;
}


function sectionTitle(
  title:
    string
): HTMLElement {

  const element =
    createElement(
      'div',
      title
    );

  element.style.cssText = `
    font-size: 11px;
    font-weight: 700;
    color: #cbd5e1;
    margin-bottom: 6px;
  `;

  return element;
}


function card():
  HTMLElement {

  const element =
    createElement(
      'div'
    );

  element.style.cssText = `
    border: 1px solid rgba(148,163,184,.17);
    border-radius: 8px;
    background: rgba(15,23,42,.38);
    padding: 9px;
  `;

  return element;
}


function list(
  values:
    string[],
  emptyText:
    string
): HTMLElement {

  const container =
    createElement(
      'div'
    );

  container.style.cssText = `
    display: grid;
    gap: 5px;
    color: #d1d5db;
    font-size: 11px;
    line-height: 1.75;
  `;


  const rows =
    values.length
      ? values
      : [
          emptyText,
        ];


  for (
    const value of
    rows
  ) {
    const row =
      createElement(
        'div'
      );

    row.style.cssText = `
      display: flex;
      gap: 6px;
      align-items: flex-start;
    `;

    const dot =
      createElement(
        'span',
        '•'
      );

    dot.style.cssText = `
      flex: 0 0 auto;
      color: #60a5fa;
    `;

    const text =
      createElement(
        'span',
        value
      );

    row.append(
      dot,
      text
    );

    container.appendChild(
      row
    );
  }

  return container;
}


function levelColor(
  level:
    StrategicAssessment['level']
): string {

  switch (
    level
  ) {
    case 'critical':
      return '#ef4444';

    case 'high':
      return '#f97316';

    case 'elevated':
      return '#eab308';

    case 'guarded':
      return '#38bdf8';

    default:
      return '#22c55e';
  }
}


function trendSymbol(
  assessment:
    StrategicAssessment
): string {

  if (
    assessment.trend ===
      'rising'
  ) {
    return '↑';
  }

  if (
    assessment.trend ===
      'falling'
  ) {
    return '↓';
  }

  return '→';
}


/* =========================================================
   Render
========================================================= */

function render(
  assessment:
    StrategicAssessment
): void {

  const host =
    panel();

  if (!host) {
    return;
  }


  let root =
    host.querySelector<HTMLElement>(
      `[${ROOT_ATTR}]`
    );


  if (!root) {
    root =
      createElement(
        'div'
      );

    root.setAttribute(
      ROOT_ATTR,
      '1'
    );

    root.dir =
      'rtl';

    host.appendChild(
      root
    );
  }


  root.replaceChildren();


  root.style.cssText = `
    direction: rtl;
    text-align: right;
    margin: 9px 10px 11px;
    border-top: 1px solid rgba(148,163,184,.20);
    padding-top: 10px;
    font-family: Tahoma, Arial, sans-serif;
  `;


  /* Header */

  const header =
    createElement(
      'div'
    );

  header.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 9px;
  `;


  const headerText =
    createElement(
      'div'
    );


  const title =
    createElement(
      'div',
      'ارزیابی راهبردی چندمنبعی'
    );

  title.style.cssText = `
    color: #f8fafc;
    font-size: 12px;
    font-weight: 800;
  `;


  const subtitle =
    createElement(
      'div',
      'تحلیل ماشینی مبتنی بر شواهد فعال سامانه'
    );

  subtitle.style.cssText = `
    color: #94a3b8;
    font-size: 9px;
    margin-top: 2px;
  `;


  headerText.append(
    title,
    subtitle
  );


  const refresh =
    document.createElement(
      'button'
    );

  refresh.type =
    'button';

  refresh.textContent =
    'ارزیابی مجدد';

  refresh.style.cssText = `
    border: 1px solid rgba(96,165,250,.40);
    border-radius: 6px;
    background: rgba(37,99,235,.15);
    color: #bfdbfe;
    font-family: Tahoma, Arial, sans-serif;
    font-size: 9px;
    padding: 5px 7px;
    cursor: pointer;
  `;

  refresh.addEventListener(
    'click',
    () => {
      void runAssessment(
        true
      );
    }
  );


  header.append(
    headerText,
    refresh
  );

  root.appendChild(
    header
  );


  /* Status summary */

  const summary =
    createElement(
      'div'
    );

  summary.style.cssText = `
    display: grid;
    grid-template-columns: repeat(4, minmax(0,1fr));
    gap: 6px;
    margin-bottom: 8px;
  `;


  const metrics:
    Array<
      [
        string,
        string,
        string
      ]
    > = [
      [
        'وضعیت',
        assessment.levelLabel,
        levelColor(
          assessment.level
        ),
      ],

      [
        'امتیاز',
        `${assessment.score}/100`,
        '#e2e8f0',
      ],

      [
        'روند',
        `${trendSymbol(
          assessment
        )} ${assessment.trendLabel}`,
        assessment.trend ===
          'rising'
          ? '#f97316'
          : assessment.trend ===
              'falling'
            ? '#22c55e'
            : '#cbd5e1',
      ],

      [
        'اطمینان',
        `${assessment.confidence}٪`,
        '#60a5fa',
      ],
    ];


  for (
    const [
      label,
      value,
      color,
    ] of metrics
  ) {
    const item =
      card();

    item.style.padding =
      '7px';

    const l =
      createElement(
        'div',
        label
      );

    l.style.cssText = `
      color: #94a3b8;
      font-size: 8px;
      margin-bottom: 3px;
    `;


    const v =
      createElement(
        'div',
        value
      );

    v.style.cssText = `
      color: ${color};
      font-size: 11px;
      font-weight: 800;
    `;


    item.append(
      l,
      v
    );

    summary.appendChild(
      item
    );
  }


  root.appendChild(
    summary
  );


  /* Significant change */

  if (
    assessment.significantChange &&
    assessment.previousScore !==
      undefined
  ) {
    const change =
      createElement(
        'div',
        `تغییر معنادار نسبت به ارزیابی قبلی: ${assessment.previousScore} ← ${assessment.score}`
      );

    change.style.cssText = `
      border: 1px solid rgba(249,115,22,.35);
      background: rgba(249,115,22,.09);
      color: #fdba74;
      border-radius: 7px;
      padding: 7px 9px;
      margin-bottom: 8px;
      font-size: 10px;
      font-weight: 700;
    `;

    root.appendChild(
      change
    );
  }


  /* Evidence summary */

  const evidenceSummary =
    card();

  evidenceSummary.style.marginBottom =
    '8px';


  evidenceSummary.appendChild(
    sectionTitle(
      'پایه شواهد'
    )
  );


  const evidenceLine =
    createElement(
      'div',
      `اخبار: ${assessment.newsCounts.critical + assessment.newsCounts.high + assessment.newsCounts.medium + assessment.newsCounts.low + assessment.newsCounts.info} | هشدارها: ${assessment.alertCounts.critical + assessment.alertCounts.high + assessment.alertCounts.medium + assessment.alertCounts.low} | تنوع منابع/سیگنال‌ها: ${assessment.sourceDiversity}`
    );

  evidenceLine.style.cssText = `
    color: #cbd5e1;
    font-size: 10px;
    line-height: 1.7;
  `;

  evidenceSummary.appendChild(
    evidenceLine
  );

  root.appendChild(
    evidenceSummary
  );


  /* Drivers */

  const drivers =
    card();

  drivers.style.marginBottom =
    '8px';

  drivers.append(
    sectionTitle(
      'محرک‌های اصلی'
    ),

    list(
      assessment.drivers,
      'محرک راهبردی برجسته‌ای شناسایی نشد.'
    )
  );

  root.appendChild(
    drivers
  );


  /* Focus areas */

  const focus =
    card();

  focus.style.marginBottom =
    '8px';

  focus.append(
    sectionTitle(
      'کانون‌های اصلی'
    ),

    list(
      assessment.focusAreas,
      'کانون جغرافیایی غالب شناسایی نشد.'
    )
  );

  root.appendChild(
    focus
  );


  /* Scenarios */

  const scenarios =
    card();

  scenarios.style.marginBottom =
    '8px';

  scenarios.appendChild(
    sectionTitle(
      'سناریوهای کوتاه‌مدت'
    )
  );


  const s24 =
    createElement(
      'div'
    );

  s24.style.cssText = `
    color: #e5e7eb;
    font-size: 10px;
    line-height: 1.8;
    margin-bottom: 6px;
  `;

  const s24Title =
    createElement(
      'strong',
      '۲۴ ساعت: '
    );

  s24.append(
    s24Title,
    document.createTextNode(
      assessment.scenario24h
    )
  );


  const s72 =
    createElement(
      'div'
    );

  s72.style.cssText = `
    color: #e5e7eb;
    font-size: 10px;
    line-height: 1.8;
  `;

  const s72Title =
    createElement(
      'strong',
      '۷۲ ساعت: '
    );

  s72.append(
    s72Title,
    document.createTextNode(
      assessment.scenario72h
    )
  );


  scenarios.append(
    s24,
    s72
  );

  root.appendChild(
    scenarios
  );


  /* Implications */

  const implications =
    card();

  implications.style.marginBottom =
    '8px';

  implications.append(
    sectionTitle(
      'پیامد برای پدافند غیرعامل'
    ),

    list(
      assessment.implications,
      'پیامد ویژه‌ای شناسایی نشد.'
    )
  );

  root.appendChild(
    implications
  );


  /* Actions */

  const actions =
    card();

  actions.style.marginBottom =
    '8px';

  actions.append(
    sectionTitle(
      'اقدامات پیشنهادی'
    ),

    list(
      assessment.recommendedActions,
      'ادامه پایش.'
    )
  );

  root.appendChild(
    actions
  );


  /* Evidence */

  const evidence =
    card();

  evidence.appendChild(
    sectionTitle(
      `شواهد مؤید (${assessment.evidence.length})`
    )
  );


  if (
    assessment.evidence.length ===
    0
  ) {
    const empty =
      createElement(
        'div',
        'شاهد قابل نمایش وجود ندارد.'
      );

    empty.style.cssText = `
      color: #94a3b8;
      font-size: 10px;
    `;

    evidence.appendChild(
      empty
    );

  } else {
    const items =
      assessment.evidence
        .slice(
          0,
          8
        );

    for (
      const item of
      items
    ) {
      const row =
        createElement(
          'div'
        );

      row.style.cssText = `
        padding: 6px 0;
        border-bottom: 1px solid rgba(148,163,184,.10);
      `;


      const rowTitle =
        createElement(
          'div',
          item.title
        );

      rowTitle.style.cssText = `
        color: #e2e8f0;
        font-size: 10px;
        line-height: 1.6;
      `;


      const meta =
        createElement(
          'div',
          `${item.kind} | ${item.priority} | ${item.source}${item.country ? ` | ${item.country}` : ''}`
        );

      meta.style.cssText = `
        color: #64748b;
        font-size: 8px;
        margin-top: 2px;
      `;


      row.append(
        rowTitle,
        meta
      );

      evidence.appendChild(
        row
      );
    }
  }


  root.appendChild(
    evidence
  );


  /* History */

  const history =
    getStrategicAssessmentHistory()
      .slice(
        0,
        4
      );


  if (
    history.length >
    1
  ) {
    const historyCard =
      card();

    historyCard.style.marginTop =
      '8px';

    historyCard.appendChild(
      sectionTitle(
        'تاریخچه تغییر وضعیت'
      )
    );


    for (
      const item of
      history
    ) {
      const when =
        new Date(
          item.generatedAt
        );

      const row =
        createElement(
          'div',
          `${when.toLocaleString('fa-IR')} — ${item.levelLabel} — ${item.score}/100 — ${item.trendLabel}`
        );

      row.style.cssText = `
        color: #94a3b8;
        font-size: 9px;
        padding: 3px 0;
      `;

      historyCard.appendChild(
        row
      );
    }


    root.appendChild(
      historyCard
    );
  }


  const footer =
    createElement(
      'div',
      `آخرین ارزیابی: ${new Date(assessment.generatedAt).toLocaleString('fa-IR')}`
    );

  footer.style.cssText = `
    color: #64748b;
    font-size: 8px;
    margin-top: 7px;
  `;

  root.appendChild(
    footer
  );
}


/* =========================================================
   Engine execution
========================================================= */

async function runAssessment(
  force =
    false
): Promise<void> {

  if (
    running &&
    !force
  ) {
    return;
  }


  running =
    true;


  try {
    const news =
      newsProvider?.() ||
      [];


    latest =
      assessStrategicSituation(
        Array.isArray(
          news
        )
          ? news
          : []
      );


    render(
      latest
    );


    window.dispatchEvent(
      new CustomEvent(
        'rasadyar:strategic-assessment-updated',
        {
          detail:
            latest,
        }
      )
    );


    console.log(
      '[StrategicAssessment] assessment complete',
      {
        level:
          latest.level,

        score:
          latest.score,

        trend:
          latest.trend,

        confidence:
          latest.confidence,
      }
    );

  } catch (
    error
  ) {
    console.error(
      '[StrategicAssessment] assessment failed',
      error
    );

  } finally {
    running =
      false;
  }
}


function scheduleSignalRefresh():
  void {

  if (
    eventTimer
  ) {
    clearTimeout(
      eventTimer
    );
  }


  eventTimer =
    setTimeout(
      () => {
        void runAssessment();
      },
      1500
    );
}


function ensureRendered():
  void {

  if (
    latest &&
    panel() &&
    !panel()?.querySelector(
      `[${ROOT_ATTR}]`
    )
  ) {
    render(
      latest
    );
  }
}


/* =========================================================
   Installer
========================================================= */

export function installStrategicAssessmentPanel(
  getNews:
    () => unknown[]
): void {

  newsProvider =
    getNews;


  if (
    installed
  ) {
    ensureRendered();
    return;
  }


  installed =
    true;


  void runAssessment(
    true
  );


  setInterval(
      () => {
        void runAssessment();
      },
      REFRESH_MS
    );


  document.addEventListener(
    'wm:intelligence-updated',
    scheduleSignalRefresh
  );


  document.addEventListener(
    'wm:breaking-news',
    scheduleSignalRefresh
  );


  observer =
    new MutationObserver(
      () => {
        ensureRendered();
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
    '[StrategicAssessment] engine installed'
  );
}
