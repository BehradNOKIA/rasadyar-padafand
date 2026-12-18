import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  rasadyarDataService,
  type RasadyarAlert,
} from "../core/rasadyar-data";


type PriorityFilter =
  | "all"
  | "critical"
  | "high"
  | "medium"
  | "low";


type StatusFilter =
  | "all"
  | RasadyarAlert["status"];


const PRIORITY_ORDER:
  Record<
    RasadyarAlert["priority"],
    number
  > = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };


const PRIORITY_LABEL:
  Record<
    RasadyarAlert["priority"],
    string
  > = {
    critical: "بحرانی",
    high: "بالا",
    medium: "متوسط",
    low: "کم",
  };


const PRIORITY_COLOR:
  Record<
    RasadyarAlert["priority"],
    string
  > = {
    critical: "#ef4444",
    high: "#f97316",
    medium: "#eab308",
    low: "#22c55e",
  };


const STATUS_LABEL:
  Record<
    RasadyarAlert["status"],
    string
  > = {
    new: "جدید",
    acknowledged: "تأیید دریافت",
    "in-review": "در حال بررسی",
    "linked-to-case": "متصل به پرونده",
    actioned: "اقدام‌شده",
    closed: "بسته‌شده",
  };


function alertTypeLabel(
  value:
    string
): string {

  const labels:
    Record<
      string,
      string
    > = {
      breaking_news:
        "خبر فوری",

      convergence:
        "همگرایی رخدادها",

      cii_spike:
        "افزایش شاخص بی‌ثباتی",

      cascade:
        "شکست آبشاری زیرساخت",

      sanctions:
        "فشار تحریمی",

      radiation:
        "هشدار پرتوی",

      composite:
        "هشدار ترکیبی",
    };


  return (
    labels[
      value
    ] ||
    value ||
    "سایر"
  );
}


function formatDate(
  value:
    string
): string {

  const date =
    new Date(
      value
    );


  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }


  try {

    return new Intl.DateTimeFormat(
      "fa-IR",
      {
        year:
          "numeric",

        month:
          "2-digit",

        day:
          "2-digit",

        hour:
          "2-digit",

        minute:
          "2-digit",

        second:
          "2-digit",
      }
    ).format(
      date
    );

  } catch {

    return date.toLocaleString();
  }
}


function ageLabel(
  value:
    string
): string {

  const ts =
    new Date(
      value
    ).getTime();


  if (
    !Number.isFinite(
      ts
    )
  ) {
    return "";
  }


  const diff =
    Math.max(
      0,
      Date.now() -
      ts
    );


  const minutes =
    Math.floor(
      diff /
      60000
    );


  if (
    minutes <
    1
  ) {
    return "همین حالا";
  }


  if (
    minutes <
    60
  ) {
    return `${minutes} دقیقه قبل`;
  }


  const hours =
    Math.floor(
      minutes /
      60
    );


  if (
    hours <
    24
  ) {
    return `${hours} ساعت قبل`;
  }


  const days =
    Math.floor(
      hours /
      24
    );


  return `${days} روز قبل`;
}


function matchesSearch(
  alert:
    RasadyarAlert,

  search:
    string
): boolean {

  const q =
    search
      .trim()
      .toLocaleLowerCase(
        "fa"
      );


  if (
    !q
  ) {
    return true;
  }


  const haystack =
    [
      alert.title,
      alert.summary,
      alert.alertType,
      alert.source,
      alert.assignedTo,
      ...(
        alert.countries ||
        []
      ),
      ...(
        alert.caseIds ||
        []
      ),
    ]
      .filter(
        Boolean
      )
      .join(
        " "
      )
      .toLocaleLowerCase(
        "fa"
      );


  return haystack.includes(
    q
  );
}


export default function AlertCenterPanel() {

  const [
    alerts,
    setAlerts,
  ] =
    useState<
      RasadyarAlert[]
    >(
      []
    );


  const [
    priorityFilter,
    setPriorityFilter,
  ] =
    useState<
      PriorityFilter
    >(
      "all"
    );


  const [
    statusFilter,
    setStatusFilter,
  ] =
    useState<
      StatusFilter
    >(
      "all"
    );


  const [
    typeFilter,
    setTypeFilter,
  ] =
    useState(
      "all"
    );


  const [
    search,
    setSearch,
  ] =
    useState(
      ""
    );


  const [
    selectedId,
    setSelectedId,
  ] =
    useState<
      string |
      null
    >(
      null
    );


  const [
    lastRefresh,
    setLastRefresh,
  ] =
    useState<
      Date
    >(
      new Date()
    );


  const loadAlerts =
    useCallback(
      () => {

        const next =
          rasadyarDataService
            .canonical
            .alerts
            .list()
            .slice()
            .sort(
              (
                a,
                b
              ) => {

                const priorityDifference =
                  PRIORITY_ORDER[
                    b.priority
                  ] -
                  PRIORITY_ORDER[
                    a.priority
                  ];


                if (
                  priorityDifference !==
                  0
                ) {
                  return priorityDifference;
                }


                return (
                  new Date(
                    b.timestamp
                  ).getTime() -
                  new Date(
                    a.timestamp
                  ).getTime()
                );
              }
            );


        setAlerts(
          next
        );


        setLastRefresh(
          new Date()
        );

      },
      []
    );


  useEffect(
    () => {

      loadAlerts();


      const timer =
        window.setInterval(
          loadAlerts,
          3000
        );


      const onIntelligenceUpdated =
        () => {
          loadAlerts();
        };


      const onStorage =
        () => {
          loadAlerts();
        };


      document.addEventListener(
        "wm:intelligence-updated",
        onIntelligenceUpdated
      );


      window.addEventListener(
        "storage",
        onStorage
      );


      return () => {

        window.clearInterval(
          timer
        );


        document.removeEventListener(
          "wm:intelligence-updated",
          onIntelligenceUpdated
        );


        window.removeEventListener(
          "storage",
          onStorage
        );
      };

    },
    [
      loadAlerts,
    ]
  );


  const counts =
    useMemo(
      () => {

        return {
          all:
            alerts.length,

          critical:
            alerts.filter(
              (
                alert
              ) =>
                alert.priority ===
                "critical"
            ).length,

          high:
            alerts.filter(
              (
                alert
              ) =>
                alert.priority ===
                "high"
            ).length,

          medium:
            alerts.filter(
              (
                alert
              ) =>
                alert.priority ===
                "medium"
            ).length,

          low:
            alerts.filter(
              (
                alert
              ) =>
                alert.priority ===
                "low"
            ).length,
        };

      },
      [
        alerts,
      ]
    );


  const typeOptions =
    useMemo(
      () =>
        Array.from(
          new Set(
            alerts
              .map(
                (
                  alert
                ) =>
                  alert.alertType
              )
              .filter(
                Boolean
              )
          )
        )
          .sort(),
      [
        alerts,
      ]
    );


  const filtered =
    useMemo(
      () => {

        return alerts.filter(
          (
            alert
          ) => {

            if (
              priorityFilter !==
                "all" &&
              alert.priority !==
                priorityFilter
            ) {
              return false;
            }


            if (
              statusFilter !==
                "all" &&
              alert.status !==
                statusFilter
            ) {
              return false;
            }


            if (
              typeFilter !==
                "all" &&
              alert.alertType !==
                typeFilter
            ) {
              return false;
            }


            return matchesSearch(
              alert,
              search
            );
          }
        );

      },
      [
        alerts,
        priorityFilter,
        statusFilter,
        typeFilter,
        search,
      ]
    );


  const selectedAlert =
    useMemo(
      () =>
        selectedId
          ? (
              alerts.find(
                (
                  alert
                ) =>
                  alert.id ===
                  selectedId
              ) ||
              null
            )
          : null,
      [
        alerts,
        selectedId,
      ]
    );


  const filterButtonStyle =
    (
      active:
        boolean,

      color?:
        string
    ):
      React.CSSProperties => ({
        border:
          active
            ? `1px solid ${color || "#60a5fa"}`
            : "1px solid #333",

        background:
          active
            ? `${color || "#2563eb"}22`
            : "#181818",

        color:
          active
            ? color || "#93c5fd"
            : "#cfcfcf",

        borderRadius:
          8,

        padding:
          "8px 10px",

        cursor:
          "pointer",

        fontFamily:
          "inherit",

        fontSize:
          12,
      });


  return (
    <div
      dir="rtl"
      style={{
        fontFamily:
          "Tahoma, Arial, sans-serif",

        color:
          "#f4f4f5",

        display:
          "flex",

        flexDirection:
          "column",

        gap:
          14,
      }}
    >

      <div
        style={{
          display:
            "flex",

          alignItems:
            "flex-start",

          justifyContent:
            "space-between",

          gap:
            16,

          flexWrap:
            "wrap",
        }}
      >

        <div>

          <div
            style={{
              fontSize:
                18,

              fontWeight:
                800,

              marginBottom:
                6,
            }}
          >
            مرکز هشدارهای عملیاتی رصدیار
          </div>

          <div
            style={{
              color:
                "#a1a1aa",

              fontSize:
                12,

              lineHeight:
                1.9,
            }}
          >
            تجمیع هشدارهای راهبردی، خبر فوری، همگرایی رخدادها،
            بی‌ثباتی، زیرساخت، تحریم و پایش پرتوی
          </div>

        </div>


        <button
          type="button"
          onClick={
            loadAlerts
          }
          style={{
            border:
              "1px solid #3f3f46",

            background:
              "#18181b",

            color:
              "#fafafa",

            borderRadius:
              8,

            padding:
              "8px 12px",

            cursor:
              "pointer",

            fontFamily:
              "inherit",
          }}
        >
          به‌روزرسانی
        </button>

      </div>


      <div
        style={{
          display:
            "grid",

          gridTemplateColumns:
            "repeat(5, minmax(90px, 1fr))",

          gap:
            8,
        }}
      >

        <button
          type="button"
          onClick={
            () =>
              setPriorityFilter(
                "all"
              )
          }
          style={
            filterButtonStyle(
              priorityFilter ===
                "all"
            )
          }
        >
          همه
          {" "}
          ({counts.all})
        </button>


        {(
          [
            "critical",
            "high",
            "medium",
            "low",
          ] as const
        ).map(
          (
            priority
          ) => (

            <button
              key={
                priority
              }
              type="button"
              onClick={
                () =>
                  setPriorityFilter(
                    priority
                  )
              }
              style={
                filterButtonStyle(
                  priorityFilter ===
                    priority,

                  PRIORITY_COLOR[
                    priority
                  ]
                )
              }
            >
              {
                PRIORITY_LABEL[
                  priority
                ]
              }
              {" "}
              ({
                counts[
                  priority
                ]
              })
            </button>

          )
        )}

      </div>


      <div
        style={{
          display:
            "grid",

          gridTemplateColumns:
            "minmax(180px, 2fr) minmax(130px, 1fr) minmax(130px, 1fr)",

          gap:
            8,
        }}
      >

        <input
          value={
            search
          }
          onChange={
            (
              event
            ) =>
              setSearch(
                event.target.value
              )
          }
          placeholder="جست‌وجو در عنوان، کشور، منبع، خلاصه و پرونده..."
          style={{
            width:
              "100%",

            boxSizing:
              "border-box",

            background:
              "#18181b",

            border:
              "1px solid #3f3f46",

            borderRadius:
              8,

            color:
              "#f4f4f5",

            padding:
              "9px 10px",

            fontFamily:
              "inherit",

            outline:
              "none",
          }}
        />


        <select
          value={
            typeFilter
          }
          onChange={
            (
              event
            ) =>
              setTypeFilter(
                event.target.value
              )
          }
          style={{
            background:
              "#18181b",

            color:
              "#f4f4f5",

            border:
              "1px solid #3f3f46",

            borderRadius:
              8,

            padding:
              "8px",

            fontFamily:
              "inherit",
          }}
        >
          <option
            value="all"
          >
            همه انواع هشدار
          </option>

          {
            typeOptions.map(
              (
                type
              ) => (

                <option
                  key={
                    type
                  }
                  value={
                    type
                  }
                >
                  {
                    alertTypeLabel(
                      type
                    )
                  }
                </option>

              )
            )
          }
        </select>


        <select
          value={
            statusFilter
          }
          onChange={
            (
              event
            ) =>
              setStatusFilter(
                event.target.value as
                  StatusFilter
              )
          }
          style={{
            background:
              "#18181b",

            color:
              "#f4f4f5",

            border:
              "1px solid #3f3f46",

            borderRadius:
              8,

            padding:
              "8px",

            fontFamily:
              "inherit",
          }}
        >
          <option
            value="all"
          >
            همه وضعیت‌ها
          </option>

          {
            (
              Object.entries(
                STATUS_LABEL
              ) as
                Array<
                  [
                    RasadyarAlert["status"],
                    string,
                  ]
                >
            ).map(
              (
                [
                  status,
                  label,
                ]
              ) => (

                <option
                  key={
                    status
                  }
                  value={
                    status
                  }
                >
                  {label}
                </option>

              )
            )
          }
        </select>

      </div>


      <div
        style={{
          color:
            "#71717a",

          fontSize:
            11,

          display:
            "flex",

          justifyContent:
            "space-between",

          gap:
            12,

          flexWrap:
            "wrap",
        }}
      >
        <span>
          نمایش {filtered.length} از {alerts.length} هشدار
        </span>

        <span>
          آخرین بازخوانی:
          {" "}
          {
            lastRefresh.toLocaleTimeString(
              "fa-IR"
            )
          }
        </span>
      </div>


      {
        alerts.length ===
        0
          ? (

              <div
                style={{
                  border:
                    "1px dashed #3f3f46",

                  borderRadius:
                    12,

                  padding:
                    24,

                  color:
                    "#a1a1aa",

                  textAlign:
                    "center",

                  lineHeight:
                    2,
                }}
              >
                هنوز هشداری در مخزن عملیاتی ثبت نشده است.
                <br />
                با تولید هشدار جدید، این صفحه به‌صورت خودکار به‌روزرسانی می‌شود.
              </div>

            )
          : filtered.length ===
            0
            ? (

                <div
                  style={{
                    border:
                      "1px dashed #3f3f46",

                    borderRadius:
                      12,

                    padding:
                      20,

                    color:
                      "#a1a1aa",

                    textAlign:
                      "center",
                  }}
                >
                  هشداری مطابق فیلترهای انتخاب‌شده وجود ندارد.
                </div>

              )
            : (

                <div
                  style={{
                    display:
                      "flex",

                    flexDirection:
                      "column",

                    gap:
                      8,
                  }}
                >

                  {
                    filtered.map(
                      (
                        alert
                      ) => {

                        const color =
                          PRIORITY_COLOR[
                            alert.priority
                          ];


                        const isSelected =
                          selectedId ===
                          alert.id;


                        return (

                          <div
                            key={
                              alert.id
                            }
                            role="button"
                            tabIndex={
                              0
                            }
                            onClick={
                              () =>
                                setSelectedId(
                                  isSelected
                                    ? null
                                    : alert.id
                                )
                            }
                            onKeyDown={
                              (
                                event
                              ) => {

                                if (
                                  event.key ===
                                    "Enter" ||
                                  event.key ===
                                    " "
                                ) {

                                  event.preventDefault();

                                  setSelectedId(
                                    isSelected
                                      ? null
                                      : alert.id
                                  );
                                }
                              }
                            }
                            style={{
                              border:
                                isSelected
                                  ? `1px solid ${color}`
                                  : "1px solid #2f2f34",

                              borderInlineStart:
                                `4px solid ${color}`,

                              background:
                                isSelected
                                  ? `${color}10`
                                  : "#151518",

                              borderRadius:
                                10,

                              padding:
                                "12px 14px",

                              cursor:
                                "pointer",

                              outline:
                                "none",
                            }}
                          >

                            <div
                              style={{
                                display:
                                  "flex",

                                justifyContent:
                                  "space-between",

                                alignItems:
                                  "flex-start",

                                gap:
                                  12,
                              }}
                            >

                              <div
                                style={{
                                  minWidth:
                                    0,

                                  flex:
                                    1,
                                }}
                              >

                                <div
                                  style={{
                                    fontWeight:
                                      700,

                                    fontSize:
                                      13,

                                    lineHeight:
                                      1.9,

                                    overflowWrap:
                                      "anywhere",
                                  }}
                                >
                                  {alert.title}
                                </div>


                                <div
                                  style={{
                                    marginTop:
                                      4,

                                    color:
                                      "#a1a1aa",

                                    fontSize:
                                      11,

                                    lineHeight:
                                      1.8,
                                  }}
                                >

                                  {
                                    alertTypeLabel(
                                      alert.alertType
                                    )
                                  }

                                  {" • "}

                                  {
                                    STATUS_LABEL[
                                      alert.status
                                    ]
                                  }

                                  {
                                    alert.countries?.length
                                      ? (
                                          <>
                                            {" • "}
                                            {
                                              alert.countries.join(
                                                "، "
                                              )
                                            }
                                          </>
                                        )
                                      : null
                                  }

                                  {" • "}

                                  {
                                    ageLabel(
                                      alert.timestamp
                                    )
                                  }

                                </div>

                              </div>


                              <div
                                style={{
                                  minWidth:
                                    68,

                                  textAlign:
                                    "center",

                                  border:
                                    `1px solid ${color}66`,

                                  background:
                                    `${color}18`,

                                  color,

                                  padding:
                                    "5px 8px",

                                  borderRadius:
                                    999,

                                  fontSize:
                                    11,

                                  fontWeight:
                                    700,
                                }}
                              >
                                {
                                  PRIORITY_LABEL[
                                    alert.priority
                                  ]
                                }
                              </div>

                            </div>


                            {
                              isSelected
                                ? (

                                    <div
                                      style={{
                                        marginTop:
                                          12,

                                        paddingTop:
                                          12,

                                        borderTop:
                                          "1px solid #2f2f34",

                                        display:
                                          "flex",

                                        flexDirection:
                                          "column",

                                        gap:
                                          9,
                                      }}
                                    >

                                      <div
                                        style={{
                                          color:
                                            "#d4d4d8",

                                          fontSize:
                                            12,

                                          lineHeight:
                                            2,

                                          whiteSpace:
                                            "pre-wrap",

                                          overflowWrap:
                                            "anywhere",
                                        }}
                                      >
                                        {
                                          alert.summary ||
                                          "خلاصه‌ای برای این هشدار ثبت نشده است."
                                        }
                                      </div>


                                      <div
                                        style={{
                                          display:
                                            "grid",

                                          gridTemplateColumns:
                                            "repeat(2, minmax(0, 1fr))",

                                          gap:
                                            7,

                                          fontSize:
                                            11,

                                          color:
                                            "#a1a1aa",
                                        }}
                                      >

                                        <div>
                                          زمان:
                                          {" "}
                                          {
                                            formatDate(
                                              alert.timestamp
                                            )
                                          }
                                        </div>


                                        <div>
                                          منبع:
                                          {" "}
                                          {
                                            alert.source ||
                                            "نامشخص"
                                          }
                                        </div>


                                        <div>
                                          وضعیت:
                                          {" "}
                                          {
                                            STATUS_LABEL[
                                              alert.status
                                            ]
                                          }
                                        </div>


                                        <div>
                                          نوع:
                                          {" "}
                                          {
                                            alertTypeLabel(
                                              alert.alertType
                                            )
                                          }
                                        </div>


                                        {
                                          typeof alert.lat ===
                                            "number" &&
                                          typeof alert.lon ===
                                            "number"
                                            ? (

                                                <div>
                                                  مختصات:
                                                  {" "}
                                                  {
                                                    alert.lat.toFixed(
                                                      4
                                                    )
                                                  }
                                                  ،
                                                  {" "}
                                                  {
                                                    alert.lon.toFixed(
                                                      4
                                                    )
                                                  }
                                                </div>

                                              )
                                            : null
                                        }


                                        {
                                          alert.assignedTo
                                            ? (

                                                <div>
                                                  مسئول:
                                                  {" "}
                                                  {
                                                    alert.assignedTo
                                                  }
                                                </div>

                                              )
                                            : null
                                        }


                                        {
                                          alert.caseIds?.length
                                            ? (

                                                <div>
                                                  پرونده‌های مرتبط:
                                                  {" "}
                                                  {
                                                    alert.caseIds.length
                                                  }
                                                </div>

                                              )
                                            : null
                                        }


                                        {
                                          alert.evidenceId
                                            ? (

                                                <div>
                                                  شناسه شاهد:
                                                  {" "}
                                                  {
                                                    alert.evidenceId
                                                  }
                                                </div>

                                              )
                                            : null
                                        }

                                      </div>


                                      {
                                        alert.sourceUrl
                                          ? (

                                              <div>

                                                <a
                                                  href={
                                                    alert.sourceUrl
                                                  }
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  onClick={
                                                    (
                                                      event
                                                    ) =>
                                                      event.stopPropagation()
                                                  }
                                                  style={{
                                                    display:
                                                      "inline-block",

                                                    color:
                                                      "#60a5fa",

                                                    fontSize:
                                                      11,

                                                    textDecoration:
                                                      "none",

                                                    border:
                                                      "1px solid #1d4ed866",

                                                    background:
                                                      "#1d4ed81c",

                                                    borderRadius:
                                                      7,

                                                    padding:
                                                      "6px 9px",
                                                  }}
                                                >
                                                  مشاهده منبع هشدار
                                                </a>

                                              </div>

                                            )
                                          : null
                                      }

                                    </div>

                                  )
                                : null
                            }

                          </div>

                        );
                      }
                    )
                  }

                </div>

              )
      }


      {
        selectedAlert
          ? (

              <div
                style={{
                  borderTop:
                    "1px solid #27272a",

                  paddingTop:
                    10,

                  color:
                    "#71717a",

                  fontSize:
                    10,

                  overflowWrap:
                    "anywhere",
                }}
              >
                شناسه هشدار:
                {" "}
                {selectedAlert.id}
              </div>

            )
          : null
      }

    </div>
  );
}
