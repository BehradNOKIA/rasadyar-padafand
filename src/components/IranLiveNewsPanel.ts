import { Panel } from './Panel';
import type { NewsItem } from '@/types';

import {
  fetchIranDomesticNews,
  IRAN_DOMESTIC_SOURCE_COUNT,
  type IranDomesticSourceState,
} from '@/services/iran-domestic-news';


type IranNewsItem =
  NewsItem & {
    countryCode?:
      string;
  };


const MAX_AGE_MS =
  24 * 60 * 60 * 1000;


const MAX_ITEMS =
  40;


/*
 * Approximate Iran boundary.
 * Used only as a geographic inclusion filter for news points.
 * Coordinates: [longitude, latitude]
 */
const IRAN_POLYGON:
  Array<
    [
      number,
      number
    ]
  > = [
    [44.0, 39.8],
    [47.0, 39.7],
    [49.5, 38.8],
    [52.5, 37.8],
    [55.5, 37.5],
    [58.5, 37.7],
    [61.2, 37.1],
    [63.2, 35.5],
    [62.0, 33.0],
    [61.2, 30.0],
    [60.8, 27.0],
    [58.5, 25.3],
    [56.0, 25.3],
    [53.5, 26.5],
    [51.0, 28.5],
    [49.0, 29.8],
    [47.5, 31.5],
    [46.0, 33.5],
    [44.8, 35.5],
    [44.0, 37.5],
    [44.0, 39.8],
  ];


/*
 * Deliberately does NOT include generic "Iran / ایران".
 * A story about Iran from Washington/London must not become
 * an "inside Iran" event just because Iran is mentioned.
 */
const IRAN_LOCAL_TERMS = [
  // Persian cities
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
  'دزفول',
  'ماهشهر',
  'چابهار',
  'قشم',
  'کیش',

  // Persian provinces / regions
  'خوزستان',
  'فارس',
  'هرمزگان',
  'سیستان و بلوچستان',
  'سیستان',
  'بلوچستان',
  'خراسان رضوی',
  'خراسان شمالی',
  'خراسان جنوبی',
  'آذربایجان شرقی',
  'آذربایجان غربی',
  'کردستان',
  'کرمانشاه',
  'لرستان',
  'گلستان',
  'مازندران',
  'گیلان',
  'مرکزی',
  'چهارمحال',
  'کهگیلویه',
  'البرز',

  // English cities / regions
  'tehran',
  'mashhad',
  'isfahan',
  'esfahan',
  'shiraz',
  'tabriz',
  'karaj',
  'qom',
  'ahvaz',
  'kerman',
  'urmia',
  'rasht',
  'zahedan',
  'hamadan',
  'hamedan',
  'yazd',
  'ardabil',
  'bandar abbas',
  'bushehr',
  'qazvin',
  'sanandaj',
  'khorramabad',
  'gorgan',
  'sari',
  'arak',
  'ilam',
  'birjand',
  'semnan',
  'shahrekord',
  'yasuj',
  'abadan',
  'khorramshahr',
  'dezful',
  'mahshahr',
  'chabahar',
  'qeshm',
  'kish',
  'khuzestan',
  'hormozgan',
  'sistan',
  'baluchestan',
  'khorasan',
  'east azerbaijan',
  'west azerbaijan',
  'kermanshah',
  'lorestan',
  'golestan',
  'mazandaran',
  'gilan',
] as const;


function normalize(
  value:
    unknown
): string {
  return String(
    value ?? ''
  )
    .toLowerCase()
    .replace(
      /\s+/g,
      ' '
    )
    .trim();
}


function pointInIran(
  lat:
    number,
  lon:
    number
): boolean {

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon)
  ) {
    return false;
  }

  /*
   * Cheap rejection first.
   */
  if (
    lat < 24 ||
    lat > 40 ||
    lon < 43 ||
    lon > 64
  ) {
    return false;
  }

  let inside =
    false;

  for (
    let i = 0,
    j =
      IRAN_POLYGON.length -
      1;

    i <
      IRAN_POLYGON.length;

    j = i++
  ) {
    const [
      xi,
      yi,
    ] =
      IRAN_POLYGON[i]!;

    const [
      xj,
      yj,
    ] =
      IRAN_POLYGON[j]!;

    const intersects =
      (
        (
          yi > lat
        ) !==
        (
          yj > lat
        )
      ) &&
      (
        lon <
        (
          (
            xj - xi
          ) *
          (
            lat - yi
          )
        ) /
        (
          (
            yj - yi
          ) ||
          1e-12
        ) +
        xi
      );

    if (
      intersects
    ) {
      inside =
        !inside;
    }
  }

  return inside;
}


function hasLocalIranTerm(
  value:
    string
): boolean {

  const candidate =
    normalize(
      value
    );

  if (!candidate) {
    return false;
  }

  return IRAN_LOCAL_TERMS.some(
    (
      term
    ) =>
      candidate.includes(
        term
      )
  );
}


function isIranLocationName(
  value:
    unknown
): boolean {

  const location =
    normalize(
      value
    );

  if (!location) {
    return false;
  }

  /*
   * A specific Iranian city/province is strong evidence.
   */
  if (
    hasLocalIranTerm(
      location
    )
  ) {
    return true;
  }

  /*
   * Generic Iran is accepted ONLY when it comes from the
   * structured location field, never merely from headline text.
   */
  return (
    location === 'iran' ||
    location === 'iran, islamic republic of' ||
    location === 'islamic republic of iran' ||
    location === 'ایران' ||
    location === 'جمهوری اسلامی ایران'
  );
}


function isIranDomesticNews(
  item:
    IranNewsItem
): boolean {

  const countryIsIran =
    normalize(
      item.countryCode
    ) ===
    'ir';


  const coordinatesInsideIran =
    typeof item.lat ===
      'number' &&
    typeof item.lon ===
      'number' &&
    pointInIran(
      item.lat,
      item.lon
    );


  const structuredIranLocation =
    isIranLocationName(
      item.locationName
    );


  /*
   * Highest-confidence case:
   * structured location explicitly resolves to Iran / an Iranian
   * city or province, AND at least one independent geographic
   * signal agrees.
   */
  if (
    structuredIranLocation &&
    (
      countryIsIran ||
      coordinatesInsideIran
    )
  ) {
    return true;
  }


  /*
   * Specific city/province in the actual story can rescue an item
   * when the geocoder omitted locationName, but it still needs an
   * independent IR country/coordinate signal.
   *
   * Generic words Iran / Iranian are deliberately NOT enough.
   */
  const searchable =
    [
      item.title,
      item.snippet,
    ]
      .filter(
        Boolean
      )
      .join(
        ' '
      );


  const specificLocalMention =
    hasLocalIranTerm(
      searchable
    );


  if (
    specificLocalMention &&
    (
      countryIsIran ||
      coordinatesInsideIran
    )
  ) {
    return true;
  }


  /*
   * IMPORTANT:
   *
   * countryCode=IR alone is NOT accepted.
   * coordinates inside Iran alone are NOT accepted.
   * generic mention of Iran alone is NOT accepted.
   *
   * This intentionally favors precision over recall.
   */
  return false;
}

function getPublishedAt(
  item:
    NewsItem
): number {

  const rawPubDate =
    item.pubDate as unknown;

  const value =
    rawPubDate instanceof Date
      ? rawPubDate
      : new Date(
          String(
            rawPubDate ?? ''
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


function threatLabel(
  item:
    NewsItem
): string {

  switch (
    item.threat?.level
  ) {
    case 'critical':
      return 'بحرانی';

    case 'high':
      return 'بالا';

    case 'medium':
      return 'متوسط';

    case 'low':
      return 'کم';

    default:
      return 'اطلاعاتی';
  }
}


function threatColor(
  item:
    NewsItem
): string {

  switch (
    item.threat?.level
  ) {
    case 'critical':
      return '#ef4444';

    case 'high':
      return '#f97316';

    case 'medium':
      return '#eab308';

    case 'low':
      return '#38bdf8';

    default:
      return '#94a3b8';
  }
}


function safeHttpUrl(
  value:
    unknown
): string | null {

  const raw =
    String(
      value ?? ''
    ).trim();

  if (!raw) {
    return null;
  }

  try {
    const parsed =
      new URL(
        raw,
        window.location.href
      );

    if (
      parsed.protocol !==
        'http:' &&
      parsed.protocol !==
        'https:'
    ) {
      return null;
    }

    return parsed.href;

  } catch {
    return null;
  }
}


function formatTime(
  timestamp:
    number
): string {

  if (!timestamp) {
    return 'زمان نامشخص';
  }

  const date =
    new Date(
      timestamp
    );

  const ageMinutes =
    Math.max(
      0,
      Math.floor(
        (
          Date.now() -
          timestamp
        ) /
        60000
      )
    );


  let relative =
    '';

  if (
    ageMinutes <
    1
  ) {
    relative =
      'لحظاتی پیش';

  } else if (
    ageMinutes <
    60
  ) {
    relative =
      `${ageMinutes.toLocaleString('fa-IR')} دقیقه پیش`;

  } else {
    const hours =
      Math.floor(
        ageMinutes /
        60
      );

    relative =
      `${hours.toLocaleString('fa-IR')} ساعت پیش`;
  }


  return `${
    date.toLocaleTimeString(
      'fa-IR',
      {
        hour:
          '2-digit',

        minute:
          '2-digit',
      }
    )
  } · ${relative}`;
}


export class IranLiveNewsPanel
  extends Panel {

  private lastFingerprint:
    string | null =
      null;

  private domesticItems:
    NewsItem[] =
      [];

  private domesticSources:
    IranDomesticSourceState[] =
      [];

  private domesticLoading =
    false;



  private readonly onDataUpdate =
    (): void => {
      this.refresh();
    };


  constructor(
    private readonly getLatestNews:
      () => NewsItem[]
  ) {

    super({
      id:
        'iran-live-news',

      title:
        'اخبار لحظه‌ای ایران',

      showCount:
        true,

      trackActivity:
        true,

      infoTooltip:
        'آخرین اخبار و رخدادهای دارای مکان مشخص در داخل ایران. اشاره صرف به ایران در یک خبر خارجی برای ورود به این پنل کافی نیست.',
    });


    document.addEventListener(
      'wm:intelligence-updated',
      this.onDataUpdate
    );


    document.addEventListener(
      'wm:breaking-news',
      this.onDataUpdate
    );


    window.setInterval(
      () => {
        this.refresh();
      },
      15000
    );


    void this.refreshDomesticFeeds();

    window.setInterval(
      () => {
        void this.refreshDomesticFeeds();
      },
      5 * 60 * 1000
    );

    this.refresh();
  }


  private async refreshDomesticFeeds():
    Promise<void> {

    if (
      this.domesticLoading
    ) {
      return;
    }


    this.domesticLoading =
      true;


    try {

      const result =
        await fetchIranDomesticNews();


      this.domesticItems =
        result.items;


      this.domesticSources =
        result.sources;




      console.log(
        '[IranLiveNewsPanel] domestic feeds updated',
        {
          items:
            result.items.length,

          sourcesOk:
            result.sources.filter(
              (
                source
              ) =>
                source.ok
            ).length,

          sourceTotal:
            result.sources.length,
        }
      );


    } catch (
      error
    ) {

      console.error(
        '[IranLiveNewsPanel] domestic feed refresh failed',
        error
      );


    } finally {

      this.domesticLoading =
        false;

      this.lastFingerprint =
        null;

      this.refresh();
    }
  }


  private getItems():
    NewsItem[] {

    const now =
      Date.now();


    let globalItems:
      NewsItem[] = [];


    try {

      const latest =
        this.getLatestNews();


      globalItems =
        Array.isArray(
          latest
        )
          ? latest
          : [];


    } catch (
      error
    ) {

      console.warn(
        '[IranLiveNewsPanel] failed to read allNews',
        error
      );
    }


    /*
     * Stream A:
     * WorldMonitor stories with independently verified Iran geography.
     */
    const verifiedGlobal =
      globalItems
        .filter(
          (
            item
          ) => {

            const published =
              getPublishedAt(
                item
              );


            if (
              published &&
              now -
                published >
                MAX_AGE_MS
            ) {
              return false;
            }


            return isIranDomesticNews(
              item as IranNewsItem
            );
          }
        );


    /*
     * Stream B:
     * Dedicated domestic Iranian media feeds.
     *
     * These were already filtered by the domestic-news service,
     * so they do not require allNews geocoding.
     */
    const directDomestic =
      this.domesticItems
        .filter(
          (
            item
          ) => {

            const published =
              getPublishedAt(
                item
              );


            return (
              !published ||
              now -
                published <=
                MAX_AGE_MS
            );
          }
        );


    const combined =
      [
        ...directDomestic,
        ...verifiedGlobal,
      ];


    combined.sort(
      (
        a,
        b
      ) =>
        getPublishedAt(
          b
        ) -
        getPublishedAt(
          a
        )
    );


    const seenTitles =
      new Set<string>();


    const seenLinks =
      new Set<string>();


    const output:
      NewsItem[] = [];


    for (
      const item of
      combined
    ) {

      const normalizedTitle =
        normalize(
          item.title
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


      const link =
        String(
          item.link ??
          ''
        ).trim();


      if (
        normalizedTitle &&
        seenTitles.has(
          normalizedTitle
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
        normalizedTitle
      ) {
        seenTitles.add(
          normalizedTitle
        );
      }


      if (
        link
      ) {
        seenLinks.add(
          link
        );
      }


      output.push(
        item
      );


      if (
        output.length >=
        MAX_ITEMS
      ) {
        break;
      }
    }


    return output;
  }

  private refresh():
    void {

    const items =
      this.getItems();


    const sourceFingerprint =
      this.domesticSources
        .map(
          (
            source
          ) =>
            `${source.domain}:${source.ok ? 1 : 0}:${source.count}`
        )
        .join(
          '|'
        );


    const fingerprint =
      items
        .map(
          (
            item
          ) =>
            `${
              item.link
            }|${
              getPublishedAt(
                item
              )
            }|${
              item.threat?.level ??
              'info'
            }`
        )
        .join(
          '||'
        ) +
      `::${sourceFingerprint}::${
        this.domesticLoading
          ? 'loading'
          : 'ready'
      }`;


    if (
      fingerprint ===
      this.lastFingerprint
    ) {
      return;
    }


    this.lastFingerprint =
      fingerprint;


    this.setCount(
      items.length
    );


    this.setDataBadge(
      items.length >
        0
        ? 'live'
        : 'unavailable'
    );


    this.render(
      items
    );
  }


  private render(
    items:
      NewsItem[]
  ): void {

    this.content
      .replaceChildren();


    const root =
      document.createElement(
        'div'
      );

    root.dir =
      'rtl';

    root.style.cssText = `
      direction: rtl;
      text-align: right;
      display: grid;
      gap: 7px;
      padding-bottom: 4px;
      font-family: Tahoma, Arial, sans-serif;
    `;


    const header =
      document.createElement(
        'div'
      );

    header.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border: 1px solid rgba(34,197,94,.20);
      background: rgba(34,197,94,.06);
      border-radius: 8px;
      padding: 7px 9px;
    `;


    const status =
      document.createElement(
        'div'
      );

    status.style.cssText = `
      display: flex;
      align-items: center;
      gap: 6px;
      color: #d1fae5;
      font-size: 10px;
      font-weight: 700;
    `;


    const dot =
      document.createElement(
        'span'
      );

    dot.style.cssText = `
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #22c55e;
      box-shadow: 0 0 8px rgba(34,197,94,.8);
      flex: 0 0 auto;
    `;


    const statusText =
      document.createElement(
        'span'
      );

    const activeDomesticSources =
      this.domesticSources
        .filter(
          (
            source
          ) =>
            source.ok
        )
        .length;


    statusText.textContent =
      this.domesticLoading
        ? 'در حال دریافت رسانه‌های داخلی...'
        : `پایش زنده داخل ایران · ${
            activeDomesticSources
          }/${
            IRAN_DOMESTIC_SOURCE_COUNT
          } منبع داخلی`;


    status.append(
      dot,
      statusText
    );


    const count =
      document.createElement(
        'div'
      );

    count.textContent =
      `${items.length.toLocaleString('fa-IR')} خبر`;

    count.style.cssText = `
      color: #94a3b8;
      font-size: 9px;
    `;


    header.append(
      status,
      count
    );


    root.appendChild(
      header
    );


    if (
      items.length ===
      0
    ) {
      const empty =
        document.createElement(
          'div'
        );

      empty.style.cssText = `
        border: 1px dashed rgba(148,163,184,.30);
        border-radius: 8px;
        padding: 14px 10px;
        color: #94a3b8;
        font-size: 10px;
        line-height: 1.8;
        text-align: center;
      `;

      const okSources =
        this.domesticSources
          .filter(
            (
              source
            ) =>
              source.ok
          )
          .length;


      if (
        this.domesticLoading
      ) {
        empty.textContent =
          'در حال دریافت آخرین اخبار رسانه‌های داخلی ایران...';

      } else if (
        okSources ===
        0 &&
        this.domesticSources.length >
        0
      ) {
        empty.textContent =
          'خوراک رسانه‌های داخلی در این لحظه در دسترس نیست. داده‌های رصدیار همچنان پایش می‌شوند.';

      } else {
        empty.textContent =
          `در ۲۴ ساعت اخیر خبر داخلی منطبق با فیلتر نمایش پیدا نشد. ${
            okSources
          } منبع داخلی با موفقیت بررسی شده است.`;
      }

      root.appendChild(
        empty
      );

      this.content.appendChild(
        root
      );

      return;
    }


    for (
      const item of
      items
    ) {

      const card =
        document.createElement(
          'article'
        );

      card.style.cssText = `
        border: 1px solid rgba(148,163,184,.16);
        border-inline-start: 3px solid ${threatColor(item)};
        border-radius: 8px;
        background: rgba(15,23,42,.34);
        padding: 8px 9px;
        cursor: ${safeHttpUrl(item.link) ? 'pointer' : 'default'};
      `;


      const title =
        document.createElement(
          'div'
        );

      title.textContent =
        item.title;

      title.style.cssText = `
        color: #f1f5f9;
        font-size: 11px;
        font-weight: 700;
        line-height: 1.75;
      `;


      const meta =
        document.createElement(
          'div'
        );

      meta.style.cssText = `
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px 8px;
        margin-top: 5px;
        color: #94a3b8;
        font-size: 8.5px;
        line-height: 1.6;
      `;


      const source =
        document.createElement(
          'span'
        );

      source.textContent =
        item.source ||
        'منبع نامشخص';


      const time =
        document.createElement(
          'span'
        );

      time.textContent =
        formatTime(
          getPublishedAt(
            item
          )
        );


      const threat =
        document.createElement(
          'span'
        );

      threat.textContent =
        `سطح: ${threatLabel(item)}`;

      threat.style.color =
        threatColor(
          item
        );


      meta.append(
        source,
        time,
        threat
      );


      if (
        item.locationName
      ) {
        const location =
          document.createElement(
            'span'
          );

        location.textContent =
          `مکان: ${item.locationName}`;

        location.style.color =
          '#93c5fd';

        meta.appendChild(
          location
        );
      }


      card.append(
        title,
        meta
      );


      if (
        item.snippet
      ) {
        const snippet =
          document.createElement(
            'div'
          );

        snippet.textContent =
          item.snippet;

        snippet.style.cssText = `
          color: #cbd5e1;
          font-size: 9px;
          line-height: 1.7;
          margin-top: 5px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        `;

        card.appendChild(
          snippet
        );
      }


      const url =
        safeHttpUrl(
          item.link
        );


      if (
        url
      ) {
        card.tabIndex =
          0;

        card.setAttribute(
          'role',
          'link'
        );

        const open =
          (): void => {
            window.open(
              url,
              '_blank',
              'noopener,noreferrer'
            );
        };


        card.addEventListener(
          'click',
          open
        );


        card.addEventListener(
          'keydown',
          (
            event
          ) => {
            if (
              event.key ===
                'Enter' ||
              event.key ===
                ' '
            ) {
              event.preventDefault();
              open();
            }
          }
        );
      }


      root.appendChild(
        card
      );
    }


    const footer =
      document.createElement(
        'div'
      );

    const activeSources =
      this.domesticSources
        .filter(
          (
            source
          ) =>
            source.ok
        )
        .length;


    footer.textContent =
      `بازه نمایش: ۲۴ ساعت اخیر · ${
        activeSources
      }/${
        IRAN_DOMESTIC_SOURCE_COUNT
      } منبع داخلی فعال · بازخوانی منابع هر ۵ دقیقه`;

    footer.style.cssText = `
      color: #64748b;
      font-size: 8px;
      text-align: center;
      padding: 4px 2px 1px;
    `;


    root.appendChild(
      footer
    );


    this.content.appendChild(
      root
    );
  }
}
