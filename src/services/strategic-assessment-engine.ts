import {
  rasadyarDataService,
} from '@/core/rasadyar-data';

import {
  getRecentAlerts,
} from '@/services/cross-module-integration';

import {
  getCachedPosture,
} from '@/services/cached-theater-posture';


/* =========================================================
   Types
========================================================= */

export type StrategicAssessmentLevel =
  | 'normal'
  | 'guarded'
  | 'elevated'
  | 'high'
  | 'critical';


export type StrategicAssessmentTrend =
  | 'rising'
  | 'stable'
  | 'falling';


export type StrategicEvidenceKind =
  | 'news'
  | 'alert'
  | 'military';


export interface StrategicAssessmentEvidence {
  id: string;
  kind: StrategicEvidenceKind;
  title: string;
  source: string;
  priority: string;
  timestamp: string;
  country?: string;
  alertType?: string;
}


export interface StrategicAssessment {
  id: string;

  generatedAt: string;

  score: number;

  level:
    StrategicAssessmentLevel;

  levelLabel:
    string;

  trend:
    StrategicAssessmentTrend;

  trendLabel:
    string;

  confidence:
    number;

  previousScore?: number;

  scoreDelta?: number;

  significantChange:
    boolean;

  drivers:
    string[];

  focusAreas:
    string[];

  evidence:
    StrategicAssessmentEvidence[];

  evidenceCount: number;

  sourceDiversity: number;

  alertCounts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };

  newsCounts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };

  scenario24h:
    string;

  scenario72h:
    string;

  implications:
    string[];

  recommendedActions:
    string[];

  fingerprint:
    string;
}


/* =========================================================
   Internal types
========================================================= */

type NewsLike = {
  id?: unknown;
  title?: unknown;
  source?: unknown;
  pubDate?: unknown;
  timestamp?: unknown;
  threatLevel?: unknown;
  category?: unknown;
  countryCode?: unknown;
  description?: unknown;
};


type AlertLike = {
  id?: unknown;
  title?: unknown;
  summary?: unknown;
  alertType?: unknown;
  priority?: unknown;
  timestamp?: unknown;
  countries?: unknown;
  source?: unknown;
};


const HISTORY_KEY =
  'rasadyar_strategic_assessment_history_v1';


const MAX_HISTORY =
  72;


const HOUR =
  60 * 60 * 1000;


const COUNTRY_NAMES:
  Record<string, string> = {
    IR: 'ایران',
    IL: 'اسرائیل',
    PS: 'فلسطین',
    SA: 'عربستان سعودی',
    YE: 'یمن',
    IQ: 'عراق',
    SY: 'سوریه',
    TR: 'ترکیه',
    AE: 'امارات',
    QA: 'قطر',
    BH: 'بحرین',
    OM: 'عمان',
    JO: 'اردن',
    LB: 'لبنان',
    EG: 'مصر',
    PK: 'پاکستان',
    IN: 'هند',
    AF: 'افغانستان',
    US: 'آمریکا',
    RU: 'روسیه',
    UA: 'اوکراین',
    CN: 'چین',
    TW: 'تایوان',
  };


/* =========================================================
   Helpers
========================================================= */

function text(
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


function clamp(
  value:
    number,
  min:
    number,
  max:
    number
): number {
  return Math.max(
    min,
    Math.min(
      max,
      value
    )
  );
}


function safeDate(
  value:
    unknown
): Date | null {

  if (
    value instanceof Date
  ) {
    return Number.isNaN(
      value.getTime()
    )
      ? null
      : value;
  }

  const raw =
    text(
      value
    );

  if (!raw) {
    return null;
  }

  const parsed =
    new Date(
      raw
    );

  return Number.isNaN(
    parsed.getTime()
  )
    ? null
    : parsed;
}


function hash(
  input:
    string
): string {

  let value =
    2166136261;

  for (
    let i = 0;
    i < input.length;
    i += 1
  ) {
    value ^=
      input.charCodeAt(
        i
      );

    value =
      Math.imul(
        value,
        16777619
      );
  }

  return (
    value >>> 0
  ).toString(
    36
  );
}


function normalizeThreat(
  value:
    unknown
):
  'critical' |
  'high' |
  'medium' |
  'low' |
  'info' {

  const raw =
    text(
      value
    )
      .toLowerCase();

  if (
    raw === 'critical' ||
    raw.includes(
      'بحرانی'
    )
  ) {
    return 'critical';
  }

  if (
    raw === 'high' ||
    raw.includes(
      'زیاد'
    ) ||
    raw.includes(
      'بالا'
    )
  ) {
    return 'high';
  }

  if (
    raw === 'medium' ||
    raw.includes(
      'متوسط'
    )
  ) {
    return 'medium';
  }

  if (
    raw === 'low' ||
    raw.includes(
      'کم'
    ) ||
    raw.includes(
      'پایین'
    )
  ) {
    return 'low';
  }

  return 'info';
}


function countryName(
  code:
    string
): string {

  const normalized =
    code
      .trim()
      .toUpperCase();

  return (
    COUNTRY_NAMES[
      normalized
    ] ||
    normalized
  );
}


export function strategicAssessmentLevelLabel(
  level:
    StrategicAssessmentLevel
): string {

  switch (
    level
  ) {
    case 'critical':
      return 'بحرانی';

    case 'high':
      return 'بالا';

    case 'elevated':
      return 'متشنج';

    case 'guarded':
      return 'تحت مراقبت';

    default:
      return 'عادی';
  }
}


export function strategicAssessmentTrendLabel(
  trend:
    StrategicAssessmentTrend
): string {

  switch (
    trend
  ) {
    case 'rising':
      return 'رو به تشدید';

    case 'falling':
      return 'رو به کاهش';

    default:
      return 'نسبتاً پایدار';
  }
}


function levelFromScore(
  score:
    number
):
  StrategicAssessmentLevel {

  if (
    score >= 78
  ) {
    return 'critical';
  }

  if (
    score >= 58
  ) {
    return 'high';
  }

  if (
    score >= 38
  ) {
    return 'elevated';
  }

  if (
    score >= 20
  ) {
    return 'guarded';
  }

  return 'normal';
}


function readHistory():
  StrategicAssessment[] {

  if (
    typeof localStorage ===
    'undefined'
  ) {
    return [];
  }

  try {
    const raw =
      localStorage.getItem(
        HISTORY_KEY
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
      ? parsed as StrategicAssessment[]
      : [];

  } catch {
    return [];
  }
}


function writeHistory(
  items:
    StrategicAssessment[]
): void {

  if (
    typeof localStorage ===
    'undefined'
  ) {
    return;
  }

  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(
        items.slice(
          0,
          MAX_HISTORY
        )
      )
    );
  } catch {
    // Browser storage failure must not disable the assessment engine.
  }
}


export function getStrategicAssessmentHistory():
  StrategicAssessment[] {

  return readHistory();
}


/* =========================================================
   News collection
========================================================= */

function collectNews(
  input:
    unknown[]
): {
  recent:
    NewsLike[];

  last2h:
    NewsLike[];

  counts: {
    critical:
      number;
    high:
      number;
    medium:
      number;
    low:
      number;
    info:
      number;
  };

  evidence:
    StrategicAssessmentEvidence[];

  sources:
    Set<string>;

  countries:
    Map<string, number>;
} {

  const now =
    Date.now();

  const recent:
    NewsLike[] = [];

  const last2h:
    NewsLike[] = [];

  const counts = {
    critical:
      0,

    high:
      0,

    medium:
      0,

    low:
      0,

    info:
      0,
  };

  const sources =
    new Set<string>();

  const countries =
    new Map<
      string,
      number
    >();

  const evidence:
    StrategicAssessmentEvidence[] = [];


  for (
    const raw of
    input
  ) {
    if (
      !raw ||
      typeof raw !==
        'object'
    ) {
      continue;
    }

    const item =
      raw as NewsLike;

    const title =
      text(
        item.title
      );

    if (!title) {
      continue;
    }

    const when =
      safeDate(
        item.pubDate ||
        item.timestamp
      );

    if (
      when &&
      now -
        when.getTime() >
        24 * HOUR
    ) {
      continue;
    }

    recent.push(
      item
    );

    if (
      when &&
      now -
        when.getTime() <=
        2 * HOUR
    ) {
      last2h.push(
        item
      );
    }

    const threat =
      normalizeThreat(
        item.threatLevel
      );

    counts[
      threat
    ] += 1;

    const source =
      text(
        item.source
      );

    if (source) {
      sources.add(
        source
      );
    }

    const country =
      text(
        item.countryCode
      )
        .toUpperCase();

    if (country) {
      countries.set(
        country,
        (
          countries.get(
            country
          ) ||
          0
        ) +
        1
      );
    }

    if (
      threat ===
        'critical' ||
      threat ===
        'high' ||
      evidence.length <
        5
    ) {
      evidence.push({
        id:
          text(
            item.id
          ) ||
          `news-${
            hash(
              title
            )
          }`,

        kind:
          'news',

        title,

        source:
          source ||
          'خبر',

        priority:
          threat,

        timestamp:
          when
            ? when.toISOString()
            : new Date()
                .toISOString(),

        country:
          country ||
          undefined,
      });
    }
  }


  return {
    recent,

    last2h,

    counts,

    evidence:
      evidence.slice(
        0,
        10
      ),

    sources,

    countries,
  };
}


/* =========================================================
   Alert collection
========================================================= */

function collectAlerts(): {
  alerts:
    AlertLike[];

  counts: {
    critical:
      number;
    high:
      number;
    medium:
      number;
    low:
      number;
  };

  evidence:
    StrategicAssessmentEvidence[];

  alertTypes:
    Map<string, number>;

  countries:
    Map<string, number>;
} {

  const byId =
    new Map<
      string,
      AlertLike
    >();


  try {
    const canonical =
      rasadyarDataService
        .canonical
        .alerts
        .list();

    for (
      const alert of
      canonical
    ) {
      const id =
        text(
          alert.id
        );

      if (id) {
        byId.set(
          id,
          alert
        );
      }
    }

  } catch (
    error
  ) {
    console.warn(
      '[StrategicAssessment] canonical alerts unavailable',
      error
    );
  }


  try {
    for (
      const alert of
      getRecentAlerts(
        24
      )
    ) {
      const id =
        text(
          alert.id
        );

      if (
        id &&
        !byId.has(
          id
        )
      ) {
        byId.set(
          id,
          alert as unknown as AlertLike
        );
      }
    }

  } catch (
    error
  ) {
    console.warn(
      '[StrategicAssessment] cross-module alerts unavailable',
      error
    );
  }


  const counts = {
    critical:
      0,

    high:
      0,

    medium:
      0,

    low:
      0,
  };

  const alertTypes =
    new Map<
      string,
      number
    >();

  const countries =
    new Map<
      string,
      number
    >();

  const evidence:
    StrategicAssessmentEvidence[] = [];

  const now =
    Date.now();

  const alerts =
    Array.from(
      byId.values()
    )
      .filter(
        (
          alert
        ) => {
          const when =
            safeDate(
              alert.timestamp
            );

          return (
            !when ||
            now -
              when.getTime() <=
              24 * HOUR
          );
        }
      );


  for (
    const alert of
    alerts
  ) {
    const priority =
      normalizeThreat(
        alert.priority
      );

    if (
      priority ===
        'info'
    ) {
      counts.medium +=
        1;
    } else {
      counts[
        priority
      ] += 1;
    }

    const alertType =
      text(
        alert.alertType
      ) ||
      'unknown';

    alertTypes.set(
      alertType,
      (
        alertTypes.get(
          alertType
        ) ||
        0
      ) +
      1
    );

    const alertCountries =
      Array.isArray(
        alert.countries
      )
        ? alert.countries
        : [];

    for (
      const rawCountry of
      alertCountries
    ) {
      const code =
        text(
          rawCountry
        )
          .toUpperCase();

      if (!code) {
        continue;
      }

      countries.set(
        code,
        (
          countries.get(
            code
          ) ||
          0
        ) +
        1
      );
    }

    const title =
      text(
        alert.title
      );

    if (
      title &&
      evidence.length <
        12
    ) {
      evidence.push({
        id:
          text(
            alert.id
          ) ||
          `alert-${
            hash(
              title
            )
          }`,

        kind:
          'alert',

        title,

        source:
          text(
            alert.source
          ) ||
          'مرکز هشدارهای رصدیار',

        priority:
          priority ===
            'info'
            ? 'medium'
            : priority,

        timestamp:
          safeDate(
            alert.timestamp
          )
            ?.toISOString() ||
          new Date()
            .toISOString(),

        country:
          alertCountries.length
            ? text(
                alertCountries[
                  0
                ]
              )
            : undefined,

        alertType,
      });
    }
  }


  return {
    alerts,

    counts,

    evidence,

    alertTypes,

    countries,
  };
}


/* =========================================================
   Military posture
========================================================= */

function collectMilitary(): {
  count:
    number;

  elevated:
    number;

  critical:
    number;

  evidence:
    StrategicAssessmentEvidence[];
} {

  let postures:
    unknown[] = [];

  try {
    const cached =
      getCachedPosture() as unknown as {
        postures?:
          unknown[];
      } | null;

    if (
      Array.isArray(
        cached?.postures
      )
    ) {
      postures =
        cached.postures;
    }

  } catch (
    error
  ) {
    console.warn(
      '[StrategicAssessment] military posture unavailable',
      error
    );
  }


  let elevated =
    0;

  let critical =
    0;

  const evidence:
    StrategicAssessmentEvidence[] = [];


  for (
    const [
      index,
      posture,
    ] of postures.entries()
  ) {
    const serialized =
      JSON.stringify(
        posture
      )
        .toLowerCase();

    const criticalSignal =
      serialized.includes(
        'critical'
      ) ||
      serialized.includes(
        'surge'
      ) ||
      serialized.includes(
        'severe'
      );

    const elevatedSignal =
      criticalSignal ||
      serialized.includes(
        'elevated'
      ) ||
      serialized.includes(
        'high'
      ) ||
      serialized.includes(
        'alert'
      );

    if (
      criticalSignal
    ) {
      critical +=
        1;
    }

    if (
      elevatedSignal
    ) {
      elevated +=
        1;
    }

    if (
      elevatedSignal &&
      evidence.length <
        4
    ) {
      evidence.push({
        id:
          `military-${index}`,

        kind:
          'military',

        title:
          'تغییر معنادار در وضعیت نظامی منطقه‌ای',

        source:
          'Military Posture',

        priority:
          criticalSignal
            ? 'critical'
            : 'high',

        timestamp:
          new Date()
            .toISOString(),
      });
    }
  }


  return {
    count:
      postures.length,

    elevated,

    critical,

    evidence,
  };
}


/* =========================================================
   Assessment logic
========================================================= */

function mergeCountries(
  ...maps:
    Array<
      Map<
        string,
        number
      >
    >
): string[] {

  const total =
    new Map<
      string,
      number
    >();


  for (
    const map of
    maps
  ) {
    for (
      const [
        key,
        value,
      ] of map
    ) {
      total.set(
        key,
        (
          total.get(
            key
          ) ||
          0
        ) +
        value
      );
    }
  }


  return Array
    .from(
      total.entries()
    )
    .sort(
      (
        a,
        b
      ) =>
        b[1] -
        a[1]
    )
    .slice(
      0,
      5
    )
    .map(
      (
        [
          code,
        ]
      ) =>
        countryName(
          code
        )
    );
}


function buildDrivers(
  news:
    ReturnType<
      typeof collectNews
    >,

  alerts:
    ReturnType<
      typeof collectAlerts
    >,

  military:
    ReturnType<
      typeof collectMilitary
    >
): string[] {

  const drivers:
    string[] = [];


  if (
    news.counts.critical >
    0
  ) {
    drivers.push(
      `${news.counts.critical} خبر با سطح بحرانی`
    );
  }


  if (
    news.counts.high >
    0
  ) {
    drivers.push(
      `${news.counts.high} خبر با سطح تهدید بالا`
    );
  }


  if (
    alerts.counts.critical >
    0
  ) {
    drivers.push(
      `${alerts.counts.critical} هشدار راهبردی بحرانی`
    );
  }


  if (
    alerts.counts.high >
    0
  ) {
    drivers.push(
      `${alerts.counts.high} هشدار راهبردی سطح بالا`
    );
  }


  const typeLabels:
    Record<
      string,
      string
    > = {
      convergence:
        'همگرایی چند سیگنال در یک محدوده',

      composite:
        'هم‌زمانی چند تهدید',

      cii_spike:
        'جهش شاخص بی‌ثباتی کشور',

      cascade:
        'ریسک شکست آبشاری زیرساخت',

      sanctions:
        'افزایش فشار تحریمی',

      radiation:
        'سیگنال پرتوی',

      breaking_news:
        'خبر فوری با اهمیت راهبردی',

      strategic_posture_manual:
        'ارزیابی دستی راهبردی',
    };


  const topTypes =
    Array.from(
      alerts.alertTypes
        .entries()
    )
      .sort(
        (
          a,
          b
        ) =>
          b[1] -
          a[1]
      )
      .slice(
        0,
        3
      );


  for (
    const [
      key,
      count,
    ] of topTypes
  ) {
    if (
      key ===
        'unknown'
    ) {
      continue;
    }

    drivers.push(
      `${
        typeLabels[
          key
        ] ||
        key
      } (${count})`
    );
  }


  if (
    military.critical >
    0
  ) {
    drivers.push(
      `${military.critical} وضعیت نظامی با نشانه بحرانی/جهشی`
    );

  } else if (
    military.elevated >
    0
  ) {
    drivers.push(
      `${military.elevated} وضعیت نظامی نیازمند توجه`
    );
  }


  return drivers.slice(
    0,
    6
  );
}


function buildImplications(
  alertTypes:
    Map<
      string,
      number
    >,
  level:
    StrategicAssessmentLevel
): string[] {

  const result:
    string[] = [];


  if (
    alertTypes.has(
      'cascade'
    )
  ) {
    result.push(
      'احتمال انتقال اختلال میان زیرساخت‌های وابسته باید در پایش تداوم خدمت لحاظ شود.'
    );
  }


  if (
    alertTypes.has(
      'convergence'
    ) ||
    alertTypes.has(
      'composite'
    )
  ) {
    result.push(
      'هم‌زمانی چند شاخص مستقل می‌تواند نشان‌دهنده شکل‌گیری یک وضعیت چندحوزه‌ای باشد.'
    );
  }


  if (
    alertTypes.has(
      'radiation'
    )
  ) {
    result.push(
      'سیگنال‌های پرتوی نیازمند راستی‌آزمایی چندمنبعی و تفکیک هشدار واقعی از داده کم‌اعتماد هستند.'
    );
  }


  if (
    alertTypes.has(
      'sanctions'
    )
  ) {
    result.push(
      'افزایش فشار تحریمی می‌تواند بر زنجیره تأمین، انرژی، حمل‌ونقل و دسترسی به اقلام حساس اثر بگذارد.'
    );
  }


  if (
    alertTypes.has(
      'cii_spike'
    )
  ) {
    result.push(
      'افزایش بی‌ثباتی در کشور یا منطقه می‌تواند احتمال اختلالات امنیتی و خدماتی را افزایش دهد.'
    );
  }


  if (
    level ===
      'critical' ||
    level ===
      'high'
  ) {
    result.push(
      'سطح فعلی مستلزم افزایش سرعت چرخه پایش، راستی‌آزمایی و ارجاع موارد مهم به تحلیل انسانی است.'
    );
  }


  if (
    result.length ===
    0
  ) {
    result.push(
      'در حال حاضر نشانه کافی برای پیامد پدافندی ویژه مشاهده نشده و ادامه پایش توصیه می‌شود.'
    );
  }


  return result.slice(
    0,
    5
  );
}


function buildRecommendedActions(
  level:
    StrategicAssessmentLevel,
  trend:
    StrategicAssessmentTrend
): string[] {

  if (
    level ===
      'critical'
  ) {
    return [
      'هشدارهای بحرانی و شواهد پشتیبان فوراً توسط کارشناس راستی‌آزمایی شوند.',
      'وابستگی‌های زیرساختی مرتبط با کانون‌های اصلی بررسی شوند.',
      'موارد تأییدشده به پرونده تحلیل و مرکز هشدارها ارجاع شوند.',
      'ارزیابی در بازه کوتاه‌تر مجدداً اجرا شود.',
    ];
  }


  if (
    level ===
      'high'
  ) {
    return [
      'سیگنال‌های سطح بالا با حداقل یک منبع مستقل دیگر تطبیق داده شوند.',
      'کانون‌های اصلی روی نقشه و روند ۲۴ ساعت اخیر بررسی شوند.',
      'موارد دارای روند تشدید برای تحلیل عمیق انتخاب شوند.',
    ];
  }


  if (
    level ===
      'elevated'
  ) {
    return [
      'پایش منابع مرتبط با محرک‌های اصلی تقویت شود.',
      'تغییرات شاخص‌ها در ارزیابی بعدی با وضعیت فعلی مقایسه شود.',
    ];
  }


  if (
    trend ===
      'rising'
  ) {
    return [
      'با وجود سطح فعلی، روند افزایشی نیازمند پایش نزدیک‌تر است.',
      'شواهد جدید در چرخه بعدی با خط مبنا مقایسه شوند.',
    ];
  }


  return [
    'پایش معمول ادامه یابد و فقط تغییرات معنادار به پرونده تحلیل منتقل شوند.',
  ];
}


function buildScenarios(
  level:
    StrategicAssessmentLevel,
  trend:
    StrategicAssessmentTrend,
  focus:
    string[]
): {
  scenario24h:
    string;

  scenario72h:
    string;
} {

  const area =
    focus.length
      ? focus
          .slice(
            0,
            2
          )
          .join(
            ' و '
          )
      : 'کانون‌های فعال';


  if (
    level ===
      'critical'
  ) {
    return {
      scenario24h:
        `در صورت استمرار سیگنال‌های فعلی، احتمال تداوم یا تشدید وضعیت بحرانی در ${area} در ۲۴ ساعت آینده بالاست.`,

      scenario72h:
        `در افق ۷۲ ساعته، بدون کاهش محرک‌های اصلی، احتمال گسترش پیامدها به حوزه‌های زیرساختی، امنیتی یا انرژی افزایش می‌یابد.`,
    };
  }


  if (
    level ===
      'high'
  ) {
    return {
      scenario24h:
        trend ===
          'rising'
          ? `روند فعلی نشان می‌دهد فشار راهبردی در ${area} ممکن است طی ۲۴ ساعت آینده افزایش یابد.`
          : `در ۲۴ ساعت آینده محتمل‌ترین وضعیت، تداوم سطح بالای تنش با نوسان محدود است.`,

      scenario72h:
        `در بازه ۷۲ ساعته، استمرار هم‌زمان چند سیگنال می‌تواند وضعیت را به سطح بحرانی نزدیک کند؛ کاهش سیگنال‌ها سناریوی جایگزین است.`,
    };
  }


  if (
    level ===
      'elevated'
  ) {
    return {
      scenario24h:
        `محتمل‌ترین سناریو در ۲۴ ساعت آینده ادامه وضعیت متشنج و نیاز به پایش نزدیک ${area} است.`,

      scenario72h:
        `در ۷۲ ساعت آینده جهت حرکت وضعیت به ورود یا عدم ورود سیگنال‌های مستقل جدید وابسته است.`,
    };
  }


  return {
    scenario24h:
      'در ۲۴ ساعت آینده تداوم وضعیت جاری محتمل‌تر از جهش ناگهانی سطح تهدید ارزیابی می‌شود.',

    scenario72h:
      'در افق ۷۲ ساعته تغییر معنادار تنها در صورت ورود شواهد جدید و هم‌زمانی چند سیگنال مستقل انتظار می‌رود.',
  };
}


/* =========================================================
   Main assessment
========================================================= */

export function assessStrategicSituation(
  rawNews:
    unknown[]
): StrategicAssessment {

  const news =
    collectNews(
      Array.isArray(
        rawNews
      )
        ? rawNews
        : []
    );


  const alerts =
    collectAlerts();


  const military =
    collectMilitary();


  /*
   * Weighted score:
   *
   * News          max 35
   * Alerts        max 40
   * Military      max 15
   * Acceleration  max 10
   */

  const newsScore =
    Math.min(
      35,
      news.counts.critical *
        8 +
      news.counts.high *
        4 +
      news.counts.medium *
        1.5 +
      news.counts.low *
        0.5
    );


  const alertScore =
    Math.min(
      40,
      alerts.counts.critical *
        12 +
      alerts.counts.high *
        7 +
      alerts.counts.medium *
        3 +
      alerts.counts.low
    );


  const militaryScore =
    Math.min(
      15,
      military.critical *
        7 +
      military.elevated *
        3
    );


  const recentRate =
    news.last2h.length /
    2;


  const baselineRate =
    Math.max(
      0,
      (
        news.recent.length -
        news.last2h.length
      ) /
      22
    );


  const accelerationScore =
    baselineRate >
      0
      ? Math.min(
          10,
          Math.max(
            0,
            (
              recentRate /
              baselineRate -
              1
            ) *
            4
          )
        )
      : news.last2h.length >=
          4
        ? 6
        : 0;


  const score =
    Math.round(
      clamp(
        newsScore +
        alertScore +
        militaryScore +
        accelerationScore,
        0,
        100
      )
    );


  const level =
    levelFromScore(
      score
    );


  const history =
    readHistory();


  const previous =
    history[
      0
    ];


  const delta =
    previous
      ? score -
        previous.score
      : 0;


  const trend:
    StrategicAssessmentTrend =
      !previous
        ? 'stable'
        : delta >=
            7
          ? 'rising'
          : delta <=
              -7
            ? 'falling'
            : 'stable';


  const focusAreas =
    mergeCountries(
      news.countries,
      alerts.countries
    );


  const drivers =
    buildDrivers(
      news,
      alerts,
      military
    );


  const evidence =
    [
      ...alerts.evidence,
      ...news.evidence,
      ...military.evidence,
    ]
      .sort(
        (
          a,
          b
        ) => {
          const rank:
            Record<
              string,
              number
            > = {
              critical:
                5,

              high:
                4,

              medium:
                3,

              low:
                2,

              info:
                1,
            };

          return (
            rank[
              b.priority
            ] ||
            0
          ) -
          (
            rank[
              a.priority
            ] ||
            0
          );
        }
      )
      .slice(
        0,
        12
      );


  const sourceDiversity =
    new Set([
      ...Array.from(
        news.sources
      ),

      ...Array.from(
        alerts.alertTypes
          .keys()
      ),

      ...(
        military.count >
          0
          ? [
              'military-posture',
            ]
          : []
      ),
    ]).size;


  const confidence =
    Math.round(
      clamp(
        35 +
        Math.min(
          30,
          evidence.length *
            3
        ) +
        Math.min(
          20,
          sourceDiversity *
            4
        ) +
        (
          alerts.alerts.length >
            0 &&
          news.recent.length >
            0
            ? 10
            : 0
        ),
        35,
        95
      )
    );


  const scenarios =
    buildScenarios(
      level,
      trend,
      focusAreas
    );


  const fingerprint =
    hash(
      [
        level,
        score,
        ...drivers,
        ...evidence
          .slice(
            0,
            6
          )
          .map(
            (
              item
            ) =>
              item.id
          ),
      ].join(
        '|'
      )
    );


  const significantChange =
    !previous ||
    previous.level !==
      level ||
    Math.abs(
      delta
    ) >=
      7;


  const assessment:
    StrategicAssessment = {

    id:
      `assessment-${
        Date.now()
      }-${
        fingerprint
      }`,

    generatedAt:
      new Date()
        .toISOString(),

    score,

    level,

    levelLabel:
      strategicAssessmentLevelLabel(
        level
      ),

    trend,

    trendLabel:
      strategicAssessmentTrendLabel(
        trend
      ),

    confidence,

    previousScore:
      previous?.score,

    scoreDelta:
      previous
        ? delta
        : undefined,

    significantChange,

    drivers,

    focusAreas,

    evidence,

    evidenceCount:
      evidence.length,

    sourceDiversity,

    alertCounts:
      alerts.counts,

    newsCounts:
      news.counts,

    scenario24h:
      scenarios.scenario24h,

    scenario72h:
      scenarios.scenario72h,

    implications:
      buildImplications(
        alerts.alertTypes,
        level
      ),

    recommendedActions:
      buildRecommendedActions(
        level,
        trend
      ),

    fingerprint,
  };


  /*
   * History is only extended when something meaningful changes.
   * The engine can run every 10 minutes without filling storage
   * with identical assessments.
   */

  const previousTime =
    previous
      ? safeDate(
          previous.generatedAt
        )?.getTime() ||
        0
      : 0;


  const longEnough =
    Date.now() -
      previousTime >=
      30 * 60 * 1000;


  const fingerprintChanged =
    previous?.fingerprint !==
    fingerprint;


  if (
    !previous ||
    significantChange ||
    (
      longEnough &&
      fingerprintChanged
    )
  ) {
    writeHistory(
      [
        assessment,
        ...history,
      ]
    );
  }


  return assessment;
}
