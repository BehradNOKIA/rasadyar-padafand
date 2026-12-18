import type {
  NewsItem,
} from '@/types';

import {
  rssProxyUrl,
} from '@/utils/proxy';


export interface IranDomesticSourceState {
  name: string;
  domain: string;
  ok: boolean;
  count: number;
  rawCount: number;
  error?: string;
}


export interface IranDomesticNewsResult {
  items: NewsItem[];
  sources: IranDomesticSourceState[];
  fetchedAt: Date;
}


type SourceDefinition = {
  name: string;
  domain: string;
  feedUrl: string;
};


export const IRAN_DOMESTIC_SOURCES:
  readonly SourceDefinition[] = [
    {
      name: 'ایرنا',
      domain: 'irna.ir',
      feedUrl: 'https://www.irna.ir/rss',
    },
    {
      name: 'ایسنا',
      domain: 'isna.ir',
      feedUrl: 'https://www.isna.ir/rss',
    },
    {
      name: 'خبرگزاری مهر',
      domain: 'mehrnews.com',
      feedUrl: 'https://www.mehrnews.com/rss',
    },
    {
      name: 'خبرآنلاین',
      domain: 'khabaronline.ir',
      feedUrl: 'https://www.khabaronline.ir/rss',
    },
    {
      name: 'عصرایران',
      domain: 'asriran.com',
      feedUrl: 'https://www.asriran.com/fa/rss/allnews',
    },
    {
      name: 'خبرگزاری صداوسیما',
      domain: 'irib-news.ir',
      feedUrl: 'https://www.irib-news.ir/fa/rss/allnews?',
    },
    {
      name: 'همشهری',
      domain: 'hamshahrionline.ir',
      feedUrl: 'http://www.hamshahrionline.ir/rss',
    },
  ] as const;


export const IRAN_DOMESTIC_SOURCE_COUNT =
  IRAN_DOMESTIC_SOURCES.length;


const MAX_ITEMS_PER_SOURCE =
  30;


const LOCAL_DOMESTIC_TERMS = [
  // Major cities
  'تهران',
  'مشهد',
  'اصفهان',
  'شیراز',
  'تبریز',
  'کرج',
  'قم',
  'اهواز',
  'کرمان',
  'ارومیه',
  'رشت',
  'زاهدان',
  'همدان',
  'یزد',
  'اردبیل',
  'بندرعباس',
  'بندر عباس',
  'بوشهر',
  'قزوین',
  'سنندج',
  'خرم‌آباد',
  'خرم آباد',
  'گرگان',
  'ساری',
  'اراک',
  'ایلام',
  'بیرجند',
  'سمنان',
  'شهرکرد',
  'یاسوج',
  'آبادان',
  'خرمشهر',
  'چابهار',

  // Provinces / regions
  'خوزستان',
  'فارس',
  'هرمزگان',
  'سیستان',
  'بلوچستان',
  'خراسان',
  'آذربایجان',
  'کردستان',
  'کرمانشاه',
  'لرستان',
  'گلستان',
  'مازندران',
  'گیلان',
  'مرکزی',
  'چهارمحال',
  'کهگیلویه',

  // Administrative / state institutions
  'استان',
  'شهرستان',
  'استاندار',
  'فرماندار',
  'شهردار',
  'شهرداری',
  'دهیاری',
  'بخشداری',
  'مجلس',
  'نمایندگان مجلس',
  'دولت',
  'هیئت دولت',
  'ریاست جمهوری',
  'رئیس جمهور',
  'قوه قضائیه',
  'دادستان',
  'وزارت کشور',
  'وزارت بهداشت',
  'وزارت نیرو',
  'وزارت نفت',
  'وزارت آموزش و پرورش',
  'وزارت راه',
  'وزارت اقتصاد',
  'وزارت صمت',
  'وزیر کشور',
  'وزیر بهداشت',
  'وزیر نیرو',
  'وزیر نفت',
  'وزیر راه',

  // Domestic economy
  'بانک مرکزی',
  'بورس تهران',
  'سازمان بورس',
  'ریال',
  'تومان',
  'یارانه',
  'کالابرگ',
  'بازار سرمایه',
  'خودرو',
  'سایپا',
  'ایران خودرو',

  // Safety / emergency / public services
  'فراجا',
  'پلیس',
  'اورژانس',
  'هلال احمر',
  'آتش نشانی',
  'آتش‌نشانی',
  'سازمان هواشناسی',
  'مدارس',
  'دانشگاه',
  'دانش آموز',
  'دانش‌آموز',

  // Infrastructure / transport / energy
  'شبکه برق',
  'قطعی برق',
  'برق',
  'آب و فاضلاب',
  'آبرسانی',
  'شرکت ملی نفت',
  'شرکت ملی گاز',
  'گازرسانی',
  'پالایشگاه',
  'پتروشیمی',
  'راه و شهرسازی',
  'جاده',
  'آزادراه',
  'بزرگراه',
  'مترو',
  'راه آهن',
  'راه‌آهن',
  'فرودگاه',
  'پرواز',
  'بنادر',
  'بندر',
] as const;


const FOREIGN_CONTEXT_TERMS = [
  'آمریکا',
  'ایالات متحده',
  'واشنگتن',
  'نیویورک',
  'اسرائیل',
  'تل آویو',
  'تل‌آویو',
  'غزه',
  'روسیه',
  'اوکراین',
  'کی‌یف',
  'مسکو',
  'چین',
  'پکن',
  'ترکیه',
  'آنکارا',
  'استانبول',
  'عربستان',
  'ریاض',
  'قطر',
  'دوحه',
  'لبنان',
  'بیروت',
  'سوریه',
  'دمشق',
  'عراق',
  'بغداد',
  'اروپا',
  'اتحادیه اروپا',
  'لندن',
  'پاریس',
  'برلین',
  'پاکستان',
  'اسلام آباد',
  'اسلام‌آباد',
  'افغانستان',
  'کابل',
  'هند',
  'دهلی',
  'ژاپن',
  'توکیو',
  'کره جنوبی',
  'کره شمالی',
  'united states',
  'washington',
  'israel',
  'gaza',
  'russia',
  'ukraine',
  'china',
  'turkey',
  'saudi',
  'qatar',
  'lebanon',
  'syria',
  'iraq',
] as const;


function normalize(
  value:
    unknown
): string {

  return String(
    value ?? ''
  )
    .replace(
      /ي/g,
      'ی'
    )
    .replace(
      /ك/g,
      'ک'
    )
    .replace(
      /\u200c/g,
      ' '
    )
    .replace(
      /\s+/g,
      ' '
    )
    .trim()
    .toLowerCase();
}


function includesAny(
  text:
    string,
  values:
    readonly string[]
): boolean {

  return values.some(
    (
      value
    ) =>
      text.includes(
        normalize(
          value
        )
      )
  );
}


function cleanHtml(
  value:
    string
): string {

  const raw =
    String(
      value ?? ''
    ).trim();

  if (!raw) {
    return '';
  }

  try {
    const doc =
      new DOMParser()
        .parseFromString(
          raw,
          'text/html'
        );

    return normalize(
      doc.body.textContent ??
      ''
    );
  } catch {
    return normalize(
      raw.replace(
        /<[^>]+>/g,
        ' '
      )
    );
  }
}


function cleanSnippet(
  value:
    string,
  title:
    string
): string {

  const cleaned =
    cleanHtml(
      value
    );

  if (!cleaned) {
    return '';
  }

  const normalizedTitle =
    normalize(
      title
    );

  if (
    cleaned ===
    normalizedTitle
  ) {
    return '';
  }

  return cleaned
    .slice(
      0,
      400
    )
    .trim();
}



/*
 * Rasadyar operational relevance filter.
 *
 * This panel is not a general-purpose Iranian news reader.
 * A story must have operational value for passive defense,
 * infrastructure protection, security, crisis monitoring,
 * resilience or strategic situational awareness.
 */
const RASADYAR_STRONG_TERMS = [
  // Security / military
  'حمله',
  'حمله مسلحانه',
  'درگیری',
  'درگیری مسلحانه',
  'انفجار',
  'ترور',
  'تروریستی',
  'خرابکاری',
  'نفوذ',
  'تهدید امنیتی',
  'موشک',
  'موشکی',
  'پهپاد',
  'پهپادی',
  'پدافند',
  'رزمایش',
  'جنگ',
  'تیراندازی',
  'مرز',
  'مرزی',

  // Cyber / communications
  'حمله سایبری',
  'سایبری',
  'هک',
  'هک شدن',
  'باج افزار',
  'باج‌افزار',
  'اختلال اینترنت',
  'قطع اینترنت',
  'اختلال مخابرات',
  'اختلال ارتباطات',
  'جنگ الکترونیک',

  // Critical infrastructure / energy
  'قطعی برق',
  'قطع برق',
  'خاموشی',
  'اختلال برق',
  'کمبود برق',
  'کمبود گاز',
  'قطع گاز',
  'کمبود سوخت',
  'پالایشگاه',
  'پتروشیمی',
  'نیروگاه',
  'خط لوله',
  'تأسیسات نفتی',
  'تاسیسات نفتی',
  'تأسیسات گازی',
  'تاسیسات گازی',
  'سد',
  'آب و فاضلاب',
  'آلودگی آب',
  'بحران آب',
  'نشت گاز',
  'نشت نفت',
  'حادثه صنعتی',

  // Transport / logistics
  'تعطیلی فرودگاه',
  'بسته شدن فرودگاه',
  'لغو پرواز',
  'اختلال پرواز',
  'بسته شدن جاده',
  'مسدود شدن جاده',
  'اختلال راه آهن',
  'اختلال راه‌آهن',
  'حادثه ریلی',
  'حادثه هوایی',
  'حادثه دریایی',
  'بندر',
  'بنادر',
  'تنگه هرمز',
  'کشتیرانی',

  // Natural hazards / emergencies
  'زلزله',
  'زمین لرزه',
  'زمین‌لرزه',
  'سیل',
  'سیلاب',
  'فرونشست',
  'رانش زمین',
  'طوفان',
  'آتش سوزی',
  'آتش‌سوزی',
  'آتش نشانی',
  'آتش‌نشانی',
  'تخلیه اضطراری',
  'وضعیت اضطراری',
  'بحران',
] as const;


const RASADYAR_MEDIUM_TERMS = [
  'سپاه',
  'ارتش',
  'فراجا',
  'پلیس',
  'مرزبانی',
  'امنیتی',
  'دفاعی',
  'نظامی',

  'زیرساخت',
  'زیرساخت حیاتی',
  'تاب آوری',
  'تاب‌آوری',
  'پدافند غیرعامل',

  'برق',
  'گاز',
  'نفت',
  'آب',
  'مخابرات',
  'اینترنت',

  'فرودگاه',
  'پرواز',
  'راه آهن',
  'راه‌آهن',
  'مترو',
  'جاده',
  'آزادراه',
  'بندر',

  'هلال احمر',
  'اورژانس',
  'امداد',
  'نجات',

  'تلفات',
  'کشته',
  'مجروح',
  'خسارت',
  'تخریب',
  'تعطیلی',
  'محدودیت',
  'اختلال',

  'تحریم',
  'تحریم نفتی',
  'تحریم بانکی',

  'اعتراض',
  'اعتصاب',
  'ناآرامی',

  // Regional strategic actors/events
  'حشد الشعبی',
  'حشدالشعبی',
  'حشد النصر',
  'حشدالنصر',
  'حزب الله',
  'حزب‌الله',
  'سنتکام',
] as const;


const RASADYAR_LOW_VALUE_TERMS = [
  'نمایشگاه کتاب',
  'نمایشگاه فرهنگی',
  'جشنواره',
  'جشنواره فیلم',
  'کنسرت',
  'سینما',
  'اکران',
  'تئاتر',
  'کتابخوانی',
  'مسابقه ورزشی',
  'فوتبال',
  'لیگ برتر',
  'نتیجه بازی',
  'گلزن',
  'سرمربی',
  'بازیکن',
  'مد و لباس',
  'آشپزی',
  'گردشگری',
  'سلبریتی',
  'بازیگر',
  'خواننده',
] as const;


function countMatchedTerms(
  text: string,
  terms: readonly string[]
): number {

  let count = 0;

  for (const term of terms) {
    if (
      text.includes(
        normalize(term)
      )
    ) {
      count += 1;
    }
  }

  return count;
}


function rasadyarRelevanceScore(
  title: string,
  snippet: string
): number {

  const text =
    normalize(
      [
        title,
        snippet,
      ]
        .filter(Boolean)
        .join(' ')
    );

  if (!text) {
    return 0;
  }

  const strong =
    countMatchedTerms(
      text,
      RASADYAR_STRONG_TERMS
    );

  const medium =
    countMatchedTerms(
      text,
      RASADYAR_MEDIUM_TERMS
    );

  const lowValue =
    countMatchedTerms(
      text,
      RASADYAR_LOW_VALUE_TERMS
    );

  /*
   * One strong operational signal is sufficient.
   * Otherwise, at least two medium-strength signals are required.
   */
  let score =
    strong * 5 +
    medium * 2 -
    lowValue * 6;

  /*
   * General cultural/sports/entertainment stories are rejected,
   * unless they also contain a genuine strong operational event.
   *
   * Example:
   *   "نمایشگاه کتاب..."            -> reject
   *   "آتش‌سوزی در نمایشگاه کتاب"   -> keep
   */
  if (
    lowValue > 0 &&
    strong === 0
  ) {
    score = Math.min(
      score,
      0
    );
  }

  return score;
}


function isRasadyarRelevant(
  title: string,
  snippet: string
): boolean {

  return (
    rasadyarRelevanceScore(
      title,
      snippet
    ) >= 4
  );
}


function isLikelyDomestic(
  title:
    string,
  snippet:
    string
): boolean {

  const text =
    normalize(
      [
        title,
        snippet,
      ]
        .filter(
          Boolean
        )
        .join(
          ' '
        )
    );

  if (!text) {
    return false;
  }

  /*
   * Location alone is not enough.
   * The story must also be operationally relevant to Rasadyar.
   */
  if (
    !isRasadyarRelevant(
      title,
      snippet
    )
  ) {
    return false;
  }

  const hasDomestic =
    includesAny(
      text,
      LOCAL_DOMESTIC_TERMS
    );

  const mentionsIran =
    (
      text.includes(
        'ایران'
      ) ||
      text.includes(
        'iran'
      )
    );

  const hasForeign =
    includesAny(
      text,
      FOREIGN_CONTEXT_TERMS
    );

  /*
   * Strong domestic markers win even when the story also references
   * a foreign actor. Example: a cabinet decision in Tehran about trade.
   */
  if (
    hasDomestic
  ) {
    return true;
  }

  /*
   * A generic Iran mention from a verified Iranian publisher is accepted
   * only when the story is not clearly centered on a foreign location.
   */
  if (
    mentionsIran &&
    !hasForeign
  ) {
    return true;
  }

  /*
   * Direct domestic publishers also carry foreign/world desks.
   * If the headline/description clearly points abroad, reject it.
   */
  if (
    hasForeign
  ) {
    return false;
  }

  /*
   * Being published by an Iranian outlet alone is not enough.
   * The story must contain an Iran/domestic signal to enter this panel.
   */
  return false;
}


function parseDate(
  raw:
    string
): {
  date: Date;
  missing: boolean;
} {

  const value =
    String(
      raw ?? ''
    ).trim();

  if (!value) {
    return {
      date:
        new Date(
          0
        ),
      missing:
        true,
    };
  }

  const date =
    new Date(
      value
    );

  if (
    !Number.isFinite(
      date.getTime()
    )
  ) {
    return {
      date:
        new Date(
          0
        ),
      missing:
        true,
    };
  }

  return {
    date,
    missing:
      false,
  };
}


function nodeText(
  item:
    Element,
  selector:
    string
): string {

  return (
    item
      .querySelector(
        selector
      )
      ?.textContent ??
    ''
  ).trim();
}


function getDescription(
  item:
    Element
): string {

  const contentEncoded =
    item
      .getElementsByTagName(
        'content:encoded'
      )[0]
      ?.textContent ??
    '';

  if (
    contentEncoded
  ) {
    return contentEncoded;
  }

  return (
    nodeText(
      item,
      'description'
    ) ||
    nodeText(
      item,
      'summary'
    ) ||
    nodeText(
      item,
      'content'
    )
  );
}


function getItemLink(
  item:
    Element,
  isAtom:
    boolean
): string {

  if (
    isAtom
  ) {
    return (
      item
        .querySelector(
          'link[href]'
        )
        ?.getAttribute(
          'href'
        ) ??
      ''
    ).trim();
  }

  return nodeText(
    item,
    'link'
  );
}


function getItemDate(
  item:
    Element,
  isAtom:
    boolean
): string {

  if (
    isAtom
  ) {
    return (
      nodeText(
        item,
        'published'
      ) ||
      nodeText(
        item,
        'updated'
      )
    );
  }

  return (
    nodeText(
      item,
      'pubDate'
    ) ||
    item
      .getElementsByTagName(
        'dc:date'
      )[0]
      ?.textContent
      ?.trim() ||
    ''
  );
}


function titleKey(
  value:
    string
): string {

  return normalize(
    value
  )
    .replace(
      /[-–—|].*$/u,
      ''
    )
    .replace(
      /[^\p{L}\p{N}\s]/gu,
      ''
    )
    .replace(
      /\s+/g,
      ' '
    )
    .trim();
}


function publishedMs(
  item:
    NewsItem
): number {

  const value =
    item.pubDate instanceof Date
      ? item.pubDate
      : new Date(
          String(
            item.pubDate ??
            ''
          )
        );

  const ms =
    value.getTime();

  return Number.isFinite(
    ms
  )
    ? ms
    : 0;
}


async function fetchOneSource(
  source:
    SourceDefinition
): Promise<{
  items: NewsItem[];
  state: IranDomesticSourceState;
}> {

  try {
    const response =
      await fetch(
        rssProxyUrl(
          source.feedUrl
        ),
        {
          cache: 'no-store',
          signal: AbortSignal.timeout(15000),
        }
      );

    if (
      !response.ok
    ) {
      throw new Error(
        `HTTP ${response.status}`
      );
    }

    const text =
      await response.text();

    const doc =
      new DOMParser()
        .parseFromString(
          text,
          'text/xml'
        );

    const parseError =
      doc.querySelector(
        'parsererror'
      );

    if (
      parseError
    ) {
      throw new Error(
        'RSS XML parse error'
      );
    }

    let itemNodes =
      Array.from(
        doc.querySelectorAll(
          'item'
        )
      );

    let isAtom =
      false;

    if (
      itemNodes.length ===
      0
    ) {
      itemNodes =
        Array.from(
          doc.querySelectorAll(
            'entry'
          )
        );

      isAtom =
        true;
    }

    const rawCount =
      itemNodes.length;

    const parsed:
      NewsItem[] = [];

    for (
      const item of
      itemNodes.slice(
        0,
        MAX_ITEMS_PER_SOURCE
      )
    ) {
      const title =
        nodeText(
          item,
          'title'
        );

      if (
        !title
      ) {
        continue;
      }

      const link =
        getItemLink(
          item,
          isAtom
        );

      const snippet =
        cleanSnippet(
          getDescription(
            item
          ),
          title
        );

      if (
        !isLikelyDomestic(
          title,
          snippet
        )
      ) {
        continue;
      }

      const {
        date:
          pubDate,
        missing:
          pubDateMissing,
      } =
        parseDate(
          getItemDate(
            item,
            isAtom
          )
        );

      /*
       * Missing or invalid dates are deliberately not synthesized as "now".
       * IranLiveNewsPanel applies a 24-hour filter, so an epoch timestamp
       * prevents undated stories from appearing falsely fresh.
       */
      const newsItem =
        {
          source:
            source.name,

          title:
            title.trim(),

          link,

          pubDate,

          pubDateMissing,

          isAlert:
            false,

          lang:
            'fa',

          snippet,

          iranDomesticSource:
            source.domain,
        } as NewsItem & {
          iranDomesticSource:
            string;
        };

      parsed.push(
        newsItem
      );
    }

    return {
      items:
        parsed,

      state: {
        name:
          source.name,

        domain:
          source.domain,

        ok:
          rawCount >
          0,

        count:
          parsed.length,

        rawCount,

        ...(
          rawCount ===
          0
            ? {
                error:
                  'RSS returned zero items',
              }
            : {}
        ),
      },
    };

  } catch (
    error
  ) {
    console.warn(
      `[IranDomesticNews] ${source.name} failed`,
      error
    );

    return {
      items:
        [],

      state: {
        name:
          source.name,

        domain:
          source.domain,

        ok:
          false,

        count:
          0,

        rawCount:
          0,

        error:
          error instanceof Error
            ? error.message
            : String(
                error
              ),
      },
    };
  }
}


export async function fetchIranDomesticNews():
  Promise<IranDomesticNewsResult> {

  const results =
    await Promise.all(
      IRAN_DOMESTIC_SOURCES.map(
        fetchOneSource
      )
    );

  const merged =
    results.flatMap(
      (
        result
      ) =>
        result.items
    );

  merged.sort(
    (
      a,
      b
    ) =>
      publishedMs(
        b
      ) -
      publishedMs(
        a
      )
  );

  const seenTitles =
    new Set<string>();

  const seenLinks =
    new Set<string>();

  const deduped:
    NewsItem[] = [];

  for (
    const item of
    merged
  ) {
    const title =
      titleKey(
        item.title
      );

    const link =
      String(
        item.link ??
        ''
      ).trim();

    if (
      title &&
      seenTitles.has(
        title
      )
    ) {
      continue;
    }

    if (
      link &&
      seenLinks.has(
        link
      )
    ) {
      continue;
    }

    if (
      title
    ) {
      seenTitles.add(
        title
      );
    }

    if (
      link
    ) {
      seenLinks.add(
        link
      );
    }

    deduped.push(
      item
    );
  }

  return {
    items:
      deduped,

    sources:
      results.map(
        (
          result
        ) =>
          result.state
      ),

    fetchedAt:
      new Date(),
  };
}
