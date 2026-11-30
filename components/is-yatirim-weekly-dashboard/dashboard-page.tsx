"use client";

import { Fragment, useMemo, useRef, useState, useEffect } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DistributionCard } from "@/components/analytics-dashboard/distribution-card";
import LottieSpinner from "@/components/global/loader/lottie-spinner";
import IsYatirimDashboardViewToggle from "@/components/is-yatirim-dashboard-view-toggle";
import {
  MOOD_ORDER,
  MOOD_TOKENS,
  sortIsYatirimUnvanOptions,
} from "@/lib/isYatirimLeadershipDashboard";
import {
  AnalyticsCard,
  AnalyticsDashboardBody,
  AnalyticsDashboardPageShell,
  AnalyticsEmptyState,
  AnalyticsErrorState,
  AnalyticsLoadingState,
  AnalyticsSectionHeading,
  AnalyticsSubheading,
} from "@/components/analytics-dashboard/dashboard-shell";
import {
  IS_YATIRIM_FEED_FORWARD_FIRST_QUESTION_ID,
  IS_YATIRIM_WEEKLY_PICKER_MIN_DATE,
  IS_YATIRIM_WEEKLY_EXCLUDED_WEEK_START_DATES,
  WEEKLY_PARTICIPATION_DAYS,
  formatWeeklyCount,
  formatWeeklyPercent,
  formatWeeklyPp,
  getLimitedWeeklyFreeTextResponses,
  getIsYatirimWeeklyQuestionModel,
  getIsYatirimPresetWeekStart,
  getIsYatirimWeekBadgeLabel,
  getMondayForIsoDate,
  getResolvedIsYatirimWeekStart,
  isIsYatirimExcludedWeeklyStartDate,
  isIsYatirimWeekStartSelectable,
  normalizeIsYatirimWeekFilter,
  type IsYatirimWeekFilter,
  type IsYatirimWeekMode,
  type WeeklyDashboardResponse,
  type WeeklyExpectationBalanceItem,
  type WeeklyFeelingBarItem,
  type WeeklyFreeTextQuestion,
  type WeeklyFreeTextResponseLimit,
  type WeeklyKpiMetric,
  type WeeklyParticipationSeries,
  type WeeklyRecognitionQuestion,
  type WeeklySegmentOption,
  type WeeklyTableRow,
} from "@/lib/isYatirimWeeklyDashboard";

type WeeklyDashboardProps = {
  response?: WeeklyDashboardResponse;
  previousParticipationResponse?: WeeklyDashboardResponse;
  selectedSegment: string;
  weekFilter: IsYatirimWeekFilter;
  dailyToken: string;
  weeklyToken: string;
  selectedUnvan: string;
  isUnvanComparisonEnabled: boolean;
  isLoading: boolean;
  isUpdating: boolean;
  latestAvailableWeekStart: string;
  errorMessage?: string | null;
  isWordPaginationEnabled: boolean;
  isFetchingNextWordPage: boolean;
  wordPaginationErrorMessage?: string | null;
  onSegmentSelect: (segment: string) => void;
  onUnvanSelect: (unvan: string) => void;
  onWeekFilterChange: (weekFilter: IsYatirimWeekFilter) => void;
  onLoadMoreWords: () => void;
};

const WEEK_OPTIONS: Array<{ mode: IsYatirimWeekMode; label: string }> = [
  { mode: "this_week", label: "Bu Hafta" },
  { mode: "last_week", label: "Geçen Hafta" },
  { mode: "last_4_weeks", label: "Son 4 Hafta" },
  { mode: "week", label: "Hafta Seç" },
];

const PARTICIPATION_COLORS = ["#0057FF", "#985DF8", "#00A878", "#FC7700"];
const CURRENT_BAR_COLOR = "#0057FF";
const PREVIOUS_BAR_COLOR = "#A9C2FF";
const GAP_COLOR = "#B03A3A";
const SURPLUS_COLOR = "#145AF2";
const FREE_TEXT_LIMITS: WeeklyFreeTextResponseLimit[] = [10, 20, 30, 40];
const FREE_TEXT_COLORS = [
  { background: "#F1F5FF", border: "#A9C2FF", text: "#2456D8" },
  { background: "#FFF4EA", border: "#F6C79E", text: "#D7651E" },
  { background: "#F5F0FF", border: "#CDB8FF", text: "#8257E6" },
  { background: "#EEF8F3", border: "#B9DECB", text: "#45966C" },
  { background: "#EEF9FA", border: "#B7DFE3", text: "#367E87" },
] as const;

const SHORT_TURKISH_MONTHS = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
];

const LONG_TURKISH_MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

const DAY_MS = 24 * 60 * 60 * 1000;
const SURVEY_WEEK_ONE_START = createUtcDate(2026, 4, 18);

type WeekDisplay = {
  isoStart: string;
  weekCode: string;
  rangeLabel: string;
  rangeLabelWithYear: string;
  monthTitle: string;
  isCurrentWeek: boolean;
  isLastWeek: boolean;
  isFuture: boolean;
  isBeforeMinimum: boolean;
  isExcluded: boolean;
};

function formatDisplayValue(
  value: number | string,
  kind: "count" | "percent" | "pp" | "text",
) {
  if (typeof value === "string") {
    return value || "-";
  }

  if (kind === "count") {
    return formatWeeklyCount(value);
  }

  if (kind === "pp") {
    return formatWeeklyPp(value);
  }

  if (kind === "percent") {
    return formatWeeklyPercent(value);
  }

  return `${value}`;
}

function formatSignedWeeklyPercent(value: number) {
  const formatted = formatWeeklyPercent(value);
  return value > 0 ? `+${formatted}` : formatted;
}

function formatWeeklyScore(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(value);
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(100, Math.max(0, value));
}

function createUtcDate(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day));
}

function getTodayUtcDate() {
  const now = new Date();
  return createUtcDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function addUtcDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

function addUtcMonths(date: Date, months: number) {
  return createUtcDate(date.getUTCFullYear(), date.getUTCMonth() + months, 1);
}

function formatUtcDate(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function parseUtcIsoDate(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = createUtcDate(year, month - 1, day);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function getUtcMonday(date: Date) {
  const dayOffset = (date.getUTCDay() + 6) % 7;
  return addUtcDays(date, -dayOffset);
}

function getWeekCode(date: Date) {
  const weekStart = getUtcMonday(date);
  const weekStartIso = formatUtcDate(weekStart);

  if (isIsYatirimExcludedWeeklyStartDate(weekStartIso)) {
    return "";
  }

  const skippedWeekCount = IS_YATIRIM_WEEKLY_EXCLUDED_WEEK_START_DATES.filter(
    (excludedWeekStart) =>
      excludedWeekStart >= formatUtcDate(SURVEY_WEEK_ONE_START) &&
      excludedWeekStart <= weekStartIso,
  ).length;
  const calendarWeekIndex = Math.floor(
    (weekStart.getTime() - SURVEY_WEEK_ONE_START.getTime()) / (7 * DAY_MS),
  );

  return `H${calendarWeekIndex - skippedWeekCount + 1}`;
}

function getSurveyWeekStartsEndingAt(endWeekStart: Date, count: number) {
  const weeks: Date[] = [];

  for (
    let cursor = getUtcMonday(endWeekStart);
    cursor >= SURVEY_WEEK_ONE_START && weeks.length < count;
    cursor = addUtcDays(cursor, -7)
  ) {
    if (!isIsYatirimExcludedWeeklyStartDate(formatUtcDate(cursor))) {
      weeks.unshift(cursor);
    }
  }

  return weeks;
}

function getPreviousSurveyWeekStart(weekStart: Date) {
  for (
    let cursor = addUtcDays(getUtcMonday(weekStart), -7);
    cursor >= SURVEY_WEEK_ONE_START;
    cursor = addUtcDays(cursor, -7)
  ) {
    if (!isIsYatirimExcludedWeeklyStartDate(formatUtcDate(cursor))) {
      return cursor;
    }
  }

  return addUtcDays(getUtcMonday(weekStart), -7);
}

function formatWeekRange(startDate: Date, includeYear = false) {
  const endDate = addUtcDays(startDate, 6);
  const startMonth = SHORT_TURKISH_MONTHS[startDate.getUTCMonth()];
  const endMonth = SHORT_TURKISH_MONTHS[endDate.getUTCMonth()];
  const startDay = startDate.getUTCDate();
  const endDay = endDate.getUTCDate();
  const range =
    startDate.getUTCMonth() === endDate.getUTCMonth()
      ? `${startDay} ${startMonth}–${endDay} ${endMonth}`
      : `${startDay} ${startMonth}–${endDay} ${endMonth}`;

  return includeYear ? `${range} ${endDate.getUTCFullYear()}` : range;
}

function getWeekDisplay(
  startDate: Date,
  todayDate = getTodayUtcDate(),
): WeekDisplay {
  const currentWeekStart = getUtcMonday(todayDate);
  const lastWeekStart = addUtcDays(currentWeekStart, -7);
  const minimumDate =
    parseUtcIsoDate(IS_YATIRIM_WEEKLY_PICKER_MIN_DATE) ||
    createUtcDate(2026, 4, 20);
  const endDate = addUtcDays(startDate, 6);

  return {
    isoStart: formatUtcDate(startDate),
    weekCode: getWeekCode(startDate),
    rangeLabel: formatWeekRange(startDate),
    rangeLabelWithYear: formatWeekRange(startDate, true),
    monthTitle: `${LONG_TURKISH_MONTHS[startDate.getUTCMonth()]} ${startDate.getUTCFullYear()}`,
    isCurrentWeek: startDate.getTime() === currentWeekStart.getTime(),
    isLastWeek: startDate.getTime() === lastWeekStart.getTime(),
    isFuture: startDate.getTime() > currentWeekStart.getTime(),
    isBeforeMinimum: endDate.getTime() < minimumDate.getTime(),
    isExcluded: isIsYatirimExcludedWeeklyStartDate(formatUtcDate(startDate)),
  };
}

function getWeekStartForMode(
  mode: IsYatirimWeekMode,
  weekStartDate?: string,
  latestAvailableWeekStart?: string,
) {
  const currentWeekStart = getUtcMonday(getTodayUtcDate());
  const resolvedWeekStart = parseUtcIsoDate(
    getMondayForIsoDate(weekStartDate || ""),
  );
  const activeWeekStart =
    parseUtcIsoDate(
      getIsYatirimPresetWeekStart("this_week", latestAvailableWeekStart || ""),
    ) || currentWeekStart;

  if (resolvedWeekStart && mode === "week") {
    return resolvedWeekStart;
  }

  if (mode === "last_week") {
    return (
      parseUtcIsoDate(
        getIsYatirimPresetWeekStart(
          "last_week",
          latestAvailableWeekStart || "",
        ),
      ) || getPreviousSurveyWeekStart(activeWeekStart)
    );
  }

  return activeWeekStart;
}

function getWeekOptionMeta(
  mode: IsYatirimWeekMode,
  weekStartDate?: string,
  latestAvailableWeekStart?: string,
) {
  const activeWeekStart = getWeekStartForMode(
    "this_week",
    undefined,
    latestAvailableWeekStart,
  );
  const startDate = getWeekStartForMode(
    mode,
    weekStartDate,
    latestAvailableWeekStart,
  );
  const display = getWeekDisplay(startDate);

  if (mode === "last_4_weeks") {
    const weekStarts = getSurveyWeekStartsEndingAt(activeWeekStart, 4);
    const firstWeekStart = weekStarts[0] || activeWeekStart;
    return {
      label: "Son 4 Hafta",
      detail: `${formatWeekRange(firstWeekStart).split("–")[0]}–${
        formatWeekRange(activeWeekStart).split("–")[1]
      }`,
      summary: `Son 4 Hafta · ${formatWeekRange(firstWeekStart).split("–")[0]}–${
        formatWeekRange(activeWeekStart).split("–")[1]
      }`,
    };
  }

  if (mode === "week") {
    return {
      label: "Hafta Seç",
      detail: `${display.weekCode} · ${display.rangeLabel}`,
      summary: `${display.weekCode} · ${display.rangeLabel}`,
    };
  }

  return {
    label: mode === "last_week" ? "Geçen Hafta" : "Bu Hafta",
    detail: `${display.weekCode} · ${display.rangeLabel}`,
    summary: `${mode === "last_week" ? "Geçen Hafta" : "Bu Hafta"} · ${
      display.weekCode
    } · ${display.rangeLabel}`,
  };
}

function WeeklyFilterPicker({
  weekFilter,
  periodLabel,
  latestAvailableWeekStart,
  isUpdating,
  onApply,
}: {
  weekFilter: IsYatirimWeekFilter;
  periodLabel: string;
  latestAvailableWeekStart: string;
  isUpdating: boolean;
  onApply: (weekFilter: IsYatirimWeekFilter) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [draftMode, setDraftMode] = useState<IsYatirimWeekMode>(
    weekFilter.mode,
  );
  const [draftWeekStartDate, setDraftWeekStartDate] = useState(
    weekFilter.weekStartDate || "",
  );
  const [isWeekListOpen, setIsWeekListOpen] = useState(
    weekFilter.mode === "week",
  );
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const selectedWeek = getWeekStartForMode(
      weekFilter.mode,
      weekFilter.weekStartDate,
      latestAvailableWeekStart,
    );
    return createUtcDate(
      selectedWeek.getUTCFullYear(),
      selectedWeek.getUTCMonth(),
      1,
    );
  });

  useEffect(() => {
    if (isOpen) {
      return;
    }

    setDraftMode(weekFilter.mode);
    setDraftWeekStartDate(weekFilter.weekStartDate || "");
    setIsWeekListOpen(weekFilter.mode === "week");
    const selectedWeek = getWeekStartForMode(
      weekFilter.mode,
      weekFilter.weekStartDate,
      latestAvailableWeekStart,
    );
    setVisibleMonth(
      createUtcDate(
        selectedWeek.getUTCFullYear(),
        selectedWeek.getUTCMonth(),
        1,
      ),
    );
  }, [
    isOpen,
    latestAvailableWeekStart,
    weekFilter.mode,
    weekFilter.weekStartDate,
  ]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isOpen]);

  const normalizedDraftFilter = normalizeIsYatirimWeekFilter({
    weekMode: draftMode,
    weekStartDate: draftWeekStartDate,
  });
  const selectedWeekStart = getWeekStartForMode(
    draftMode,
    draftWeekStartDate,
    latestAvailableWeekStart,
  );
  const selectedWeekDisplay = getWeekDisplay(selectedWeekStart);
  const weekRows = useMemo(() => {
    const firstDayOfMonth = createUtcDate(
      visibleMonth.getUTCFullYear(),
      visibleMonth.getUTCMonth(),
      1,
    );
    const lastDayOfMonth = createUtcDate(
      visibleMonth.getUTCFullYear(),
      visibleMonth.getUTCMonth() + 1,
      0,
    );
    const firstWeekStart = getUtcMonday(firstDayOfMonth);
    const rows: WeekDisplay[] = [];

    for (
      let cursor = firstWeekStart;
      cursor <= lastDayOfMonth;
      cursor = addUtcDays(cursor, 7)
    ) {
      if (cursor.getUTCMonth() === visibleMonth.getUTCMonth()) {
        const week = getWeekDisplay(cursor);

        if (cursor >= SURVEY_WEEK_ONE_START && !week.isExcluded) {
          rows.push(week);
        }
      }
    }

    return rows;
  }, [visibleMonth]);
  const minimumSelectableDate =
    parseUtcIsoDate(IS_YATIRIM_WEEKLY_PICKER_MIN_DATE) ||
    createUtcDate(2026, 4, 20);
  const minimumSelectableMonth = createUtcDate(
    minimumSelectableDate.getUTCFullYear(),
    minimumSelectableDate.getUTCMonth(),
    1,
  );
  const isPreviousMonthDisabled =
    visibleMonth.getUTCFullYear() < minimumSelectableMonth.getUTCFullYear() ||
    (visibleMonth.getUTCFullYear() ===
      minimumSelectableMonth.getUTCFullYear() &&
      visibleMonth.getUTCMonth() <= minimumSelectableMonth.getUTCMonth());
  const latestAvailableWeekDate = parseUtcIsoDate(latestAvailableWeekStart);
  const latestAvailableMonth = latestAvailableWeekDate
    ? createUtcDate(
        latestAvailableWeekDate.getUTCFullYear(),
        latestAvailableWeekDate.getUTCMonth(),
        1,
      )
    : null;
  const isNextMonthDisabled = Boolean(
    latestAvailableMonth && visibleMonth >= latestAvailableMonth,
  );
  const isApplyDisabled =
    isUpdating ||
    (normalizedDraftFilter.mode === weekFilter.mode &&
      normalizedDraftFilter.weekStartDate === weekFilter.weekStartDate) ||
    (draftMode === "week" &&
      (!normalizedDraftFilter.weekStartDate ||
        !isIsYatirimWeekStartSelectable(
          normalizedDraftFilter.weekStartDate,
          latestAvailableWeekStart,
        )));

  return (
    <div className="static sm:relative" ref={containerRef}>
      <button
        className="inline-flex items-center gap-2 rounded-full border border-[#0057FF]/18 bg-[#EEF4FF] px-4 py-2 font-poppins text-sm font-semibold text-[#0057FF] transition-colors hover:border-[#0057FF]/35"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <CalendarDays className="h-4 w-4" />
        <span>{periodLabel || "Dönem yükleniyor"}</span>
        <ChevronDown
          className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen ? (
        <div className="absolute left-0 right-0 top-[calc(100%+12px)] z-[60] w-auto overflow-hidden rounded-[24px] border border-[#171717]/10 bg-[#FFFDF8] shadow-[0_24px_60px_rgba(23,23,23,0.16)] backdrop-blur-sm sm:left-auto sm:right-0 sm:w-[min(92vw,430px)]">
          <div className="space-y-2.5 p-4">
            {WEEK_OPTIONS.filter((option) => option.mode !== "week").map(
              (option) => {
                const meta = getWeekOptionMeta(
                  option.mode,
                  undefined,
                  latestAvailableWeekStart,
                );
                const isActive = draftMode === option.mode;

                return (
                  <button
                    className={`flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-left font-poppins transition-colors ${
                      isActive
                        ? "border-[#0057FF] bg-[#2D58F3] text-white shadow-[0_18px_32px_rgba(0,87,255,0.24)]"
                        : "border-[#171717]/10 bg-white text-[#171717] hover:border-[#0057FF]/22"
                    }`}
                    key={option.mode}
                    onClick={() => {
                      setDraftMode(option.mode);
                      setDraftWeekStartDate("");
                      setIsWeekListOpen(false);
                    }}
                    type="button"
                  >
                    <span className="text-sm font-semibold sm:text-base">
                      {option.label}
                    </span>
                    <span
                      className={`text-xs font-semibold sm:text-sm ${
                        isActive ? "text-white/74" : "text-[#171717]/62"
                      }`}
                    >
                      {meta.detail}
                    </span>
                  </button>
                );
              },
            )}
          </div>

          <div className="mx-4 border-t border-[#D8CDBA]" />

          <div className="p-4">
            <button
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 font-poppins text-sm font-semibold transition-colors sm:text-base ${
                draftMode === "week"
                  ? "border-[#0057FF]/18 bg-white text-[#171717]"
                  : "border-[#171717]/10 bg-white text-[#171717] hover:border-[#0057FF]/22"
              }`}
              onClick={() => {
                setDraftMode("week");
                setIsWeekListOpen((current) => !current);
              }}
              type="button"
            >
              Hafta Seç
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  isWeekListOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isWeekListOpen ? (
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <button
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#171717]/10 bg-[#F7F1E8] transition-colors ${
                      isPreviousMonthDisabled
                        ? "cursor-not-allowed text-[#171717]/20"
                        : "text-[#171717]/58 hover:text-[#171717]"
                    }`}
                    disabled={isPreviousMonthDisabled}
                    onClick={() =>
                      setVisibleMonth((current) => addUtcMonths(current, -1))
                    }
                    type="button"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <p className="font-poppins text-base font-semibold text-[#171717]">
                    {LONG_TURKISH_MONTHS[visibleMonth.getUTCMonth()]}{" "}
                    {visibleMonth.getUTCFullYear()}
                  </p>
                  <button
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#171717]/10 bg-[#F7F1E8] transition-colors ${
                      isNextMonthDisabled
                        ? "cursor-not-allowed text-[#171717]/20"
                        : "text-[#171717]/58 hover:text-[#171717]"
                    }`}
                    disabled={isNextMonthDisabled}
                    onClick={() =>
                      setVisibleMonth((current) => addUtcMonths(current, 1))
                    }
                    type="button"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-1.5">
                  {weekRows.map((week) => {
                    const isSelected =
                      draftMode === "week" &&
                      draftWeekStartDate === week.isoStart;
                    const isDisabled =
                      week.isBeforeMinimum ||
                      !isIsYatirimWeekStartSelectable(
                        week.isoStart,
                        latestAvailableWeekStart,
                      );
                    const badgeLabel = getIsYatirimWeekBadgeLabel(
                      week.isoStart,
                      latestAvailableWeekStart,
                    );

                    return (
                      <button
                        className={`grid w-full grid-cols-[44px_1fr_auto] items-center gap-3 rounded-xl px-4 py-2.5 text-left font-poppins transition-colors ${
                          isSelected
                            ? "bg-[#2D58F3] text-white shadow-[0_16px_28px_rgba(0,87,255,0.22)]"
                            : isDisabled
                              ? "cursor-not-allowed text-[#171717]/18"
                              : "text-[#171717] hover:bg-[#0057FF]/7"
                        }`}
                        disabled={isDisabled}
                        key={week.isoStart}
                        onClick={() => {
                          setDraftMode("week");
                          setDraftWeekStartDate(week.isoStart);
                        }}
                        type="button"
                      >
                        <span
                          className={`text-sm font-semibold ${
                            isSelected ? "text-white/78" : "text-[#171717]/42"
                          }`}
                        >
                          {week.weekCode}
                        </span>
                        <span className="text-sm font-semibold sm:text-base">
                          {week.rangeLabel}
                        </span>
                        {badgeLabel ? (
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              isSelected
                                ? "bg-white/22 text-white"
                                : "bg-[#0057FF]/9 text-[#0057FF]"
                            }`}
                          >
                            {badgeLabel}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-[#171717]/10 bg-[#FFFDF8]/92 px-4 py-3">
            <p className="font-poppins text-sm font-semibold text-[#171717]">
              {draftMode === "week"
                ? `${selectedWeekDisplay.weekCode} · ${selectedWeekDisplay.rangeLabelWithYear}`
                : getWeekOptionMeta(
                    draftMode,
                    undefined,
                    latestAvailableWeekStart,
                  ).summary}
            </p>
            <button
              className={`rounded-full px-4 py-2 font-poppins text-sm font-semibold text-white shadow-[0_14px_28px_rgba(0,87,255,0.25)] transition-colors ${
                isApplyDisabled
                  ? "cursor-not-allowed bg-[#171717]/30 shadow-none"
                  : "bg-[#2D58F3] hover:bg-[#0047D2]"
              }`}
              disabled={isApplyDisabled}
              onClick={() => {
                onApply(normalizedDraftFilter);
                setIsOpen(false);
              }}
              type="button"
            >
              Uygula
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function WeeklyHeader({
  response,
  weekFilter,
  latestAvailableWeekStart,
  selectedSegment,
  dailyToken,
  weeklyToken,
  selectedUnvan,
  isUnvanComparisonEnabled,
  isUpdating,
  onWeekFilterChange,
}: {
  response?: WeeklyDashboardResponse;
  weekFilter: IsYatirimWeekFilter;
  latestAvailableWeekStart: string;
  selectedSegment: string;
  dailyToken: string;
  weeklyToken: string;
  selectedUnvan: string;
  isUnvanComparisonEnabled: boolean;
  isUpdating: boolean;
  onWeekFilterChange: (weekFilter: IsYatirimWeekFilter) => void;
}) {
  const periodLabel = response?.meta.periodLabel || "Dönem yükleniyor";

  return (
    <header className="relative z-30 overflow-visible rounded-[30px] border border-[#171717]/10 bg-[#F8F2E7]/80 shadow-[0_24px_60px_rgba(23,23,23,0.08)] backdrop-blur-sm">
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_85%_18%,rgba(255,255,255,0.72),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.55),rgba(255,255,255,0.18))]" />
      <div className="relative z-10">
        <div className="flex flex-col gap-4 border-b border-[#171717]/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex flex-wrap items-center gap-4">
            <Image
              alt="UP"
              className="h-10 w-auto shrink-0 sm:h-12"
              height={64}
              src="/up.svg"
              width={96}
            />
            <div className="h-8 w-px bg-[#171717]/10" />
            <Image
              alt="İş Yatırım"
              className="h-8 w-auto object-contain sm:h-10"
              height={80}
              src="/is-yatirim-logo.png"
              width={220}
            />
          </div>
          <div className="relative flex flex-wrap items-center gap-3 sm:justify-end">
            <IsYatirimDashboardViewToggle
              active="weekly"
              dailyToken={dailyToken}
              isUnvanComparisonEnabled={isUnvanComparisonEnabled}
              segment={selectedSegment}
              selectedUnvan={selectedUnvan}
              weeklyToken={weeklyToken}
            />
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00A878]/20 bg-[#00A878]/10 px-3 py-1.5 font-poppins text-xs font-semibold uppercase tracking-[0.22em] text-[#0B7D5E]">
              <span className="h-2 w-2 rounded-full bg-[#00A878]" />
              CANLI
            </div>
            {isUpdating ? (
              <div className="inline-flex items-center gap-3 rounded-full border border-[#D7B154] bg-[#FFF2BF] px-4 py-2 font-poppins text-sm font-semibold text-[#A06C00]">
                <LottieSpinner className="!py-0" size={24} />
                Güncelleniyor
              </div>
            ) : null}
            <WeeklyFilterPicker
              isUpdating={isUpdating}
              latestAvailableWeekStart={latestAvailableWeekStart}
              onApply={onWeekFilterChange}
              periodLabel={periodLabel}
              weekFilter={weekFilter}
            />
          </div>
        </div>
        <div className="px-5 py-8 text-left sm:px-7 sm:py-10 lg:py-11">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#0057FF]/20 bg-[#0057FF]/8 px-3 py-1 font-poppins text-xs font-semibold tracking-[0.24em] text-[#0057FF]">
            <Sparkles className="h-3.5 w-3.5" />
            HAFTALIK NABIZ ANKETİ
          </div>
          <h1 className="mt-5 max-w-5xl font-righteous text-[2.15rem] leading-none text-[#171717] sm:text-[2.65rem] lg:text-[3.1rem]">
            İş Yatırım - Haftalık Nabız Anketi
          </h1>
          <p className="mt-3 font-poppins text-base font-medium text-[#171717]/52 sm:text-lg">
            {periodLabel}
          </p>
        </div>
      </div>
    </header>
  );
}

const TURKISH_UPPERCASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bANKETI\b/g, "ANKETİ"],
  [/\bBAGLANTI\b/g, "BAĞLANTI"],
  [/\bDEGISIM\b/g, "DEĞİŞİM"],
  [/\bDEVECIOĞLU\b/g, "DEVECİOĞLU"],
  [/\bFATIH\b/g, "FATİH"],
  [/\bGUNCEL\b/g, "GÜNCEL"],
  [/\bGUNLUK\b/g, "GÜNLÜK"],
  [/\bHARIKA\b/g, "HARİKA"],
  [/\bHAZIRAN\b/g, "HAZİRAN"],
  [/\bISTE\b/g, "İŞTE"],
  [/\bIYI\b/g, "İYİ"],
  [/İYI/g, "İYİ"],
  [/\bKELIME\b/g, "KELİME"],
  [/\bOLCUM\b/g, "ÖLÇÜM"],
  [/\bONCEKI\b/g, "ÖNCEKİ"],
  [/\bSISTEMLER\b/g, "SİSTEMLER"],
  [/ŞIRKET/g, "ŞİRKET"],
  [/\bTARIH\b/g, "TARİH"],
  [/\bVELI\b/g, "VELİ"],
  [/\bVERISI\b/g, "VERİSİ"],
  [/\bYÖNETIM\b/g, "YÖNETİM"],
];

function withTurkishUppercaseCharacters(value: string) {
  return TURKISH_UPPERCASE_REPLACEMENTS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value,
  );
}

function displayTurkishText(value: string) {
  return withTurkishUppercaseCharacters(value);
}

function abbreviatePersonName(value: string) {
  const normalized = displayTurkishText(value).trim();
  const parts = normalized.split(/\s+/).filter(Boolean);

  if (parts.length < 2) {
    return normalized;
  }

  const surname = parts.at(-1) || "";
  const initials = parts
    .slice(0, -1)
    .map((part) => `${part.charAt(0).toLocaleUpperCase("tr-TR")}.`)
    .join("");

  return `${initials} ${surname}`;
}

function formatSegmentTabLabel(segment: WeeklySegmentOption) {
  if (segment.type !== "gmy") {
    return displayTurkishText(segment.label);
  }

  return abbreviatePersonName(segment.label);
}

function SegmentTabs({
  segments,
  selectedSegment,
  onSegmentSelect,
}: {
  segments: WeeklySegmentOption[];
  selectedSegment: string;
  onSegmentSelect: (segment: string) => void;
}) {
  if (!segments.length) {
    return null;
  }

  return (
    <div className="relative z-0 border-y border-[#171717]/10 bg-[#FFFFFF]/82 shadow-[0_10px_26px_rgba(23,23,23,0.05)] backdrop-blur-sm">
      <div className="flex w-full flex-wrap items-center gap-2 px-4 py-4 sm:gap-3 sm:px-5 lg:px-6">
        {segments.map((segment) => {
          const isActive = selectedSegment === segment.id;

          return (
            <button
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-2 font-poppins text-sm font-semibold tracking-[0.01em] transition-colors sm:text-base lg:px-4 ${
                isActive
                  ? "bg-[#0057FF] text-white shadow-[0_8px_18px_rgba(0,87,255,0.24)]"
                  : "text-[#171717]/62 hover:text-[#171717]"
              }`}
              key={segment.id}
              onClick={() => onSegmentSelect(segment.id)}
              type="button"
            >
              {formatSegmentTabLabel(segment)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UnvanTabs({
  unvans,
  selectedUnvan,
  onUnvanSelect,
}: {
  unvans: WeeklySegmentOption[];
  selectedUnvan: string;
  onUnvanSelect: (unvan: string) => void;
}) {
  if (!unvans.length) {
    return null;
  }

  const sortedUnvans = sortIsYatirimUnvanOptions(unvans);

  return (
    <div className="relative z-0 border-b border-[#171717]/10 bg-[#FFFFFF]/82 shadow-[0_10px_26px_rgba(23,23,23,0.04)] backdrop-blur-sm">
      <div className="flex w-full flex-wrap items-center gap-2 px-4 py-4 sm:gap-3 sm:px-5 lg:px-6">
        {sortedUnvans.map((unvan) => {
          const isActive = selectedUnvan === unvan.id;

          return (
            <button
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-2 font-poppins text-sm font-bold tracking-[0.01em] transition-colors sm:text-base lg:px-4 ${
                isActive
                  ? "bg-[#0057FF] text-white shadow-[0_8px_18px_rgba(0,87,255,0.24)]"
                  : "text-[#0057FF]/75 hover:text-[#0057FF]"
              }`}
              key={unvan.id}
              onClick={() => onUnvanSelect(unvan.id)}
              type="button"
            >
              {displayTurkishText(unvan.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function KpiCard({
  metric,
  kind,
  color,
  icon,
  positiveDeltaTone = "negative",
}: {
  metric: WeeklyKpiMetric;
  kind: "count" | "percent" | "pp" | "text";
  color: string;
  icon: React.ReactNode;
  positiveDeltaTone?: "positive" | "negative";
}) {
  const positiveDeltaClass =
    positiveDeltaTone === "positive"
      ? "font-semibold text-[#2E7D32]"
      : "font-semibold text-[#B03A3A]";
  const negativeDeltaClass =
    positiveDeltaTone === "positive"
      ? "font-semibold text-[#B03A3A]"
      : "font-semibold text-[#2E7D32]";

  return (
    <AnalyticsCard>
      <div
        className="mb-4 h-1 rounded-full"
        style={{ backgroundColor: color }}
      />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-poppins text-xs font-semibold uppercase tracking-[0.24em] text-[#171717]/55">
            {metric.label}
          </p>
          <p
            className="mt-3 break-words font-righteous text-4xl leading-none sm:text-5xl"
            style={{ color }}
          >
            {formatDisplayValue(metric.value, kind)}
          </p>
        </div>
        <div
          className="shrink-0 rounded-2xl p-3"
          style={{ backgroundColor: `${color}1F`, color }}
        >
          {icon}
        </div>
      </div>
      {metric.subtitle || metric.delta !== undefined ? (
        <p className="mt-4 font-poppins text-sm text-[#171717]/62">
          {metric.delta !== undefined ? (
            <span
              className={
                metric.delta > 0
                  ? positiveDeltaClass
                  : metric.delta < 0
                    ? negativeDeltaClass
                    : "font-semibold text-[#171717]/48"
              }
            >
              {metric.deltaUnit === "percent"
                ? formatSignedWeeklyPercent(metric.delta)
                : formatWeeklyPp(metric.delta)}
            </span>
          ) : null}
          {metric.delta !== undefined && metric.subtitle ? " · " : null}
          {metric.subtitle || metric.deltaLabel}
        </p>
      ) : null}
    </AnalyticsCard>
  );
}

function KpiGrid({ response }: { response: WeeklyDashboardResponse }) {
  const kpis = response.selectedSegment.kpis;
  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        color="#0057FF"
        icon={<Users className="h-6 w-6" />}
        kind="count"
        metric={{
          ...kpis.participant,
          label: kpis.participant.label || "Katılımcı",
        }}
        positiveDeltaTone="positive"
      />
      <KpiCard
        color="#171717"
        icon={<TrendingUp className="h-6 w-6" />}
        kind="percent"
        metric={{
          ...kpis.noneOnly,
          label: kpis.noneOnly.label || "Hiçbiri",
        }}
      />
      <KpiCard
        color="#B03A3A"
        icon={<AlertTriangle className="h-6 w-6" />}
        kind="text"
        metric={{
          ...kpis.topExpectationGap,
          value:
            typeof kpis.topExpectationGap.value === "number"
              ? kpis.topExpectationGap.label
              : kpis.topExpectationGap.value,
          label: "Tek beklenti açığı",
        }}
      />
      <KpiCard
        color="#B03A3A"
        icon={<TrendingDown className="h-6 w-6" />}
        kind="pp"
        metric={{
          label: `${kpis.topExpectationGap.label} açığı`,
          value:
            typeof kpis.topExpectationGap.value === "number"
              ? kpis.topExpectationGap.value
              : 0,
          subtitle: kpis.topExpectationGap.subtitle,
          delta: kpis.topExpectationGap.delta,
          deltaLabel: kpis.topExpectationGap.deltaLabel,
        }}
      />
    </section>
  );
}

function ParticipantKpiGrid({
  response,
}: {
  response: WeeklyDashboardResponse;
}) {
  const participant = response.selectedSegment.kpis.participant;
  const noFeedback = response.selectedSegment.recognitionQuestions.find(
    (question) =>
      question.questionId === IS_YATIRIM_FEED_FORWARD_FIRST_QUESTION_ID,
  )?.noFeedback;

  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        color="#0057FF"
        icon={<Users className="h-6 w-6" />}
        kind="count"
        metric={{
          ...participant,
          label: participant.label || "Katılımcı",
        }}
        positiveDeltaTone="positive"
      />
      {noFeedback ? (
        <KpiCard
          color="#171717"
          icon={<Users className="h-6 w-6" />}
          kind="count"
          metric={{
            label: "İleri bildirim almadım",
            value: noFeedback.respondentCount,
            subtitle: formatWeeklyPercent(noFeedback.percentage),
          }}
        />
      ) : null}
    </section>
  );
}

function EmptyInlineState({ children }: { children: string }) {
  return (
    <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-dashed border-[#171717]/14 bg-[#FFFFFF]/62 p-6 text-center font-poppins text-sm font-semibold uppercase tracking-[0.18em] text-[#171717]/42">
      {children}
    </div>
  );
}

function ComparisonTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-[#171717]/10 bg-[#171717] px-4 py-3 text-white shadow-2xl">
      <p className="font-poppins text-xs uppercase tracking-[0.2em] text-white/55">
        {label}
      </p>
      <div className="mt-3 space-y-2">
        {payload.map((entry) => (
          <div
            className="flex items-center justify-between gap-8 font-poppins text-sm"
            key={entry.name}
          >
            <span className="text-white/70">{entry.name}</span>
            <span
              className="font-righteous text-2xl leading-none"
              style={{ color: entry.color }}
            >
              {formatWeeklyPercent(entry.value || 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function getCategoryTickLines(label: string) {
  if (label.toLocaleLowerCase("tr-TR").includes("birlikte değer")) {
    return ["Birlikte Değer", "Yaratmak"];
  }

  if (label.toLocaleLowerCase("tr-TR").includes("hiçbirini")) {
    return ["Hiçbirini"];
  }

  return label.length > 16 ? label.split(" ") : [label];
}

function CategoryAxisTick({
  x,
  y,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const lines = getCategoryTickLines(payload?.value || "");

  return (
    <g transform={`translate(${x || 0},${y || 0})`}>
      {lines.map((line, index) => (
        <text
          dy={index === 0 ? 16 : 31}
          fill="#171717"
          fillOpacity={0.58}
          fontFamily="var(--font-poppins)"
          fontSize={12}
          fontWeight={600}
          key={`${line}-${index}`}
          textAnchor="middle"
          x={0}
          y={0}
        >
          {line}
        </text>
      ))}
    </g>
  );
}

function extractWeekLegendLabel(value?: string) {
  const label = value?.trim();

  if (!label) {
    return "";
  }

  const weekMatch = label.match(/\bH\d+\b/i);

  if (weekMatch?.[0]) {
    return weekMatch[0].toLocaleUpperCase("tr-TR");
  }

  return label.split(/[·–-]/)[0]?.trim() || label;
}

function getPreviousWeekLegendLabel(currentLabel: string) {
  const match = currentLabel.match(/^H(\d+)$/i);

  if (!match?.[1]) {
    return "";
  }

  const previousWeekNumber = Math.max(Number(match[1]) - 1, 0);
  const paddedWeekNumber = `${previousWeekNumber}`.padStart(
    match[1].length,
    "0",
  );

  return `H${paddedWeekNumber}`;
}

function getComparisonLegendLabels(response?: WeeklyDashboardResponse) {
  const mode = response?.meta.weekFilter.mode;

  if (mode === "last_4_weeks") {
    return {
      current: "4 haftalık ortalama",
      previous: "Önceki 4 haftalık ortalama",
    };
  }

  if (response?.meta.weekFilter) {
    const currentWeekStart = parseUtcIsoDate(
      getResolvedIsYatirimWeekStart(response.meta.weekFilter),
    );

    if (currentWeekStart) {
      const previousWeekStart = getPreviousSurveyWeekStart(currentWeekStart);

      return {
        current: getWeekCode(currentWeekStart),
        previous: getWeekCode(previousWeekStart),
      };
    }
  }

  const currentLabel = extractWeekLegendLabel(
    response?.meta.weekFilter.periodLabel ||
      response?.meta.weekFilter.weekLabel ||
      response?.meta.weekFilter.label ||
      response?.meta.periodLabel,
  );
  const previousLabel =
    extractWeekLegendLabel(
      response?.meta.previousWeekFilter?.periodLabel ||
        response?.meta.previousWeekFilter?.weekLabel ||
        response?.meta.previousWeekFilter?.label,
    ) || getPreviousWeekLegendLabel(currentLabel);

  return {
    current: currentLabel || "Seçili dönem",
    previous: previousLabel || "Önceki dönem",
  };
}

function VerticalComparisonChart({
  title,
  items,
  dotColor,
  currentLabel,
  previousLabel,
}: {
  title: string;
  items: WeeklyFeelingBarItem[];
  dotColor: string;
  currentLabel: string;
  previousLabel: string;
}) {
  const chartData = items;
  const previousColor = dotColor === "#985DF8" ? "#D7BEFF" : PREVIOUS_BAR_COLOR;
  const currentColor = dotColor === "#985DF8" ? "#985DF8" : CURRENT_BAR_COLOR;
  const hasPreviousData = chartData.some((item) => item.previous > 0);

  return (
    <AnalyticsCard>
      <AnalyticsSubheading dotColor={dotColor}>{title}</AnalyticsSubheading>
      {chartData.length ? (
        <div className="h-[360px]">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              data={chartData}
              margin={{ bottom: 2, left: 6, right: 24, top: 34 }}
            >
              <CartesianGrid
                stroke="#171717"
                strokeOpacity={0.08}
                vertical={false}
              />
              <XAxis
                axisLine={{ stroke: "#171717", strokeOpacity: 0.12 }}
                dataKey="label"
                height={58}
                interval={0}
                tick={<CategoryAxisTick />}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                domain={[0, 100]}
                tick={{
                  fill: "#171717",
                  fillOpacity: 0.5,
                  fontFamily: "var(--font-poppins)",
                  fontSize: 12,
                }}
                tickFormatter={(value: number) => `${value}%`}
                tickLine={false}
              />
              <Tooltip
                content={<ComparisonTooltip />}
                cursor={{ fill: "#171717", opacity: 0.04 }}
              />
              <Legend
                align="right"
                height={28}
                iconType="rect"
                verticalAlign="top"
                wrapperStyle={{
                  color: "rgba(23,23,23,0.58)",
                  fontFamily: "var(--font-poppins)",
                  fontSize: 12,
                  fontWeight: 600,
                  paddingBottom: 8,
                }}
              />
              {hasPreviousData ? (
                <Bar
                  barSize={28}
                  dataKey="previous"
                  fill={previousColor}
                  name={previousLabel}
                  radius={[8, 8, 0, 0]}
                >
                  <LabelList
                    dataKey="previous"
                    fill="#171717"
                    fillOpacity={0.42}
                    fontFamily="var(--font-poppins)"
                    fontSize={12}
                    fontWeight={700}
                    formatter={(value: unknown) =>
                      formatWeeklyPercent(Number(value) || 0)
                    }
                    position="top"
                  />
                </Bar>
              ) : null}
              <Bar
                barSize={28}
                dataKey="current"
                fill={currentColor}
                name={currentLabel}
                radius={[8, 8, 0, 0]}
              >
                <LabelList
                  dataKey="current"
                  fill="#171717"
                  fillOpacity={0.56}
                  fontFamily="var(--font-poppins)"
                  fontSize={12}
                  fontWeight={700}
                  formatter={(value: unknown) =>
                    formatWeeklyPercent(Number(value) || 0)
                  }
                  position="top"
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyInlineState>Grafik verisi bulunamadı</EmptyInlineState>
      )}
    </AnalyticsCard>
  );
}

function RecognitionProgressBar({
  value,
  color = "#0057FF",
}: {
  value: number;
  color?: string;
}) {
  const width = clampPercent(value);

  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-[#EFEAE0]">
      <div
        className="h-full rounded-full transition-[width] duration-700"
        style={{ backgroundColor: color, width: `${width}%` }}
      />
    </div>
  );
}

function RecognitionQuestionCard({
  question,
}: {
  question: WeeklyRecognitionQuestion;
}) {
  const distributionRows = ["1", "2", "3", "4"].map(
    (score) => question.distribution[score],
  );

  return (
    <AnalyticsCard>
      <AnalyticsSubheading dotColor="#0057FF">
        {question.questionText}
      </AnalyticsSubheading>
      <div className="mb-6 flex flex-col gap-4 rounded-[26px] border border-[#171717]/8 bg-[linear-gradient(180deg,#FFFDF8_0%,#F8F2E7_100%)] p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-poppins text-xs font-semibold tracking-[0.2em] text-[#171717]/45">
            ORTALAMA SKOR
          </p>
          <p className="mt-2 font-righteous text-5xl leading-none text-[#171717]">
            {formatWeeklyScore(question.averageScore)}
          </p>
          <p className="mt-2 font-poppins text-xs font-semibold tracking-[0.16em] text-[#171717]/42">
            {`${formatWeeklyCount(question.respondentCount)} YANIT`}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="font-poppins text-xs font-semibold tracking-[0.2em] text-[#171717]/45">
            3 + 4 POZİTİF
          </p>
          <p className="mt-2 font-righteous text-4xl leading-none text-[#00A878]">
            {formatWeeklyPercent(question.positiveRate)}
          </p>
        </div>
      </div>
      <div className="space-y-5">
        {distributionRows.map((item) => (
          <div key={item.score}>
            <div className="mb-2 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-poppins text-sm font-semibold text-[#171717]/84">
                  {item.label}
                </p>
                <p className="mt-1 font-poppins text-xs font-semibold tracking-[0.16em] text-[#171717]/42">
                  {`${formatWeeklyCount(item.respondentCount)} YANIT`}
                </p>
              </div>
              <p className="shrink-0 font-righteous text-3xl leading-none text-[#171717]">
                {formatWeeklyPercent(item.percentage)}
              </p>
            </div>
            <RecognitionProgressBar
              color={item.score >= 3 ? "#00A878" : "#0057FF"}
              value={item.percentage}
            />
          </div>
        ))}
      </div>
    </AnalyticsCard>
  );
}

function RecognitionQuestionsSection({
  questions,
}: {
  questions: WeeklyRecognitionQuestion[];
}) {
  return (
    <>
      <AnalyticsSectionHeading>TAKDİR DAĞILIMI</AnalyticsSectionHeading>
      {questions.length ? (
        <section className="grid gap-4 xl:grid-cols-2">
          {questions.map((question) => (
            <RecognitionQuestionCard key={question.id} question={question} />
          ))}
        </section>
      ) : (
        <AnalyticsEmptyState
          description="Seçili segment veya unvan için bu haftaya ait Likert yanıtı bulunmuyor."
          title="Henüz Likert yanıtı yok"
        />
      )}
    </>
  );
}

function FeedForwardQuestionsSection({
  questions,
  periodLabel,
  showNoFeedback = true,
}: {
  questions: WeeklyRecognitionQuestion[];
  periodLabel: string;
  showNoFeedback?: boolean;
}) {
  return (
    <>
      <AnalyticsSectionHeading>İLERİ BİLDİRİM DAĞILIMI</AnalyticsSectionHeading>
      <section className="grid gap-4">
        {questions.map((question) => (
          <DistributionCard
            key={question.questionId}
            title={question.questionText}
            periodLabel={periodLabel.toLocaleUpperCase("tr-TR")}
            averageScore={question.respondentCount ? question.averageScore : null}
            positiveLabel="KATILIYORUM + TAMAMEN KATILIYORUM"
            positiveRate={question.respondentCount ? question.positiveRate : null}
            noFeedback={showNoFeedback ? question.noFeedback : undefined}
            rows={["1", "2", "3", "4"].map((score, index) => ({
              ...question.distribution[score],
              id: score,
              color: MOOD_TOKENS[MOOD_ORDER[index]].color,
              emoji: MOOD_TOKENS[MOOD_ORDER[index]].emoji,
            }))}
          />
        ))}
      </section>
    </>
  );
}

function FreeTextLimitControl({
  limit,
  onLimitChange,
  isWordPaginationEnabled,
}: {
  limit: WeeklyFreeTextResponseLimit | "all";
  onLimitChange: (limit: WeeklyFreeTextResponseLimit | "all") => void;
  isWordPaginationEnabled: boolean;
}) {
  const options = isWordPaginationEnabled
    ? FREE_TEXT_LIMITS.filter((option) => option !== 40)
    : FREE_TEXT_LIMITS;

  return (
    <div
      aria-label="Gösterilecek yanıt sayısı"
      className="flex w-fit rounded-full border border-[#171717]/10 bg-white/70 p-1 shadow-sm"
      role="group"
    >
      {options.map((option) => {
        const isActive = option === limit;

        return (
          <button
            aria-pressed={isActive}
            className={`rounded-full px-3 py-2 font-poppins text-xs font-semibold transition-colors sm:px-4 ${
              isActive
                ? "bg-[#0057FF] text-white shadow-sm"
                : "text-[#171717]/55 hover:bg-white hover:text-[#171717]"
            }`}
            key={option}
            onClick={() => onLimitChange(option)}
            type="button"
          >
            {`Top ${option}`}
          </button>
        );
      })}
      {isWordPaginationEnabled ? (
        <button
          aria-pressed={limit === "all"}
          className={`rounded-full px-3 py-2 font-poppins text-xs font-semibold transition-colors sm:px-4 ${
            limit === "all"
              ? "bg-[#0057FF] text-white shadow-sm"
              : "text-[#171717]/55 hover:bg-white hover:text-[#171717]"
          }`}
          onClick={() => onLimitChange("all")}
          type="button"
        >
          Tümü
        </button>
      ) : null}
    </div>
  );
}

function FreeTextQuestionCard({
  question,
  limit,
  colorIndex,
}: {
  question: WeeklyFreeTextQuestion;
  limit: WeeklyFreeTextResponseLimit | "all";
  colorIndex: number;
}) {
  const responses =
    limit === "all"
      ? question.responses
      : getLimitedWeeklyFreeTextResponses(question.responses, limit);

  return (
    <AnalyticsCard>
      <AnalyticsSubheading
        dotColor={FREE_TEXT_COLORS[colorIndex % FREE_TEXT_COLORS.length].text}
      >
        {question.questionText}
      </AnalyticsSubheading>
      <p className="mb-5 font-poppins text-xs font-semibold uppercase tracking-[0.16em] text-[#171717]/42">
        {`${formatWeeklyCount(question.respondentCount)} yanıt · ${formatWeeklyCount(
          question.uniqueAnswerCount,
        )} benzersiz cevap`}
      </p>
      {responses.length ? (
        <div className="flex flex-wrap items-start gap-2.5">
          {responses.map((response, index) => {
            const colors = FREE_TEXT_COLORS[index % FREE_TEXT_COLORS.length];

            return (
              <div
                className="max-w-full rounded-[26px] border px-4 py-2.5 font-poppins text-sm font-semibold leading-6 shadow-[0_1px_0_rgba(23,23,23,0.02)]"
                key={`${response.text}-${index}`}
                style={{
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <span className="whitespace-normal break-words">
                  {response.text}
                </span>
                <span className="ml-2 inline-block align-baseline text-[11px] font-bold opacity-75">
                  {response.count}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyInlineState>Henüz yanıt yok</EmptyInlineState>
      )}
    </AnalyticsCard>
  );
}

function FreeTextQuestionsSection({
  questions,
  limit,
  onLimitChange,
  isWordPaginationEnabled,
  isFetchingNextWordPage,
  errorMessage,
  onLoadMore,
}: {
  questions: WeeklyFreeTextQuestion[];
  limit: WeeklyFreeTextResponseLimit | "all";
  onLimitChange: (limit: WeeklyFreeTextResponseLimit | "all") => void;
  isWordPaginationEnabled: boolean;
  isFetchingNextWordPage: boolean;
  errorMessage?: string | null;
  onLoadMore: () => void;
}) {
  const hasNextPage = questions.some(
    (question) => question.pagination?.hasNextPage,
  );

  useEffect(() => {
    if (
      limit !== "all" ||
      !isWordPaginationEnabled ||
      !hasNextPage ||
      isFetchingNextWordPage ||
      errorMessage
    ) {
      return;
    }

    onLoadMore();
  }, [
    errorMessage,
    hasNextPage,
    isFetchingNextWordPage,
    isWordPaginationEnabled,
    limit,
    onLoadMore,
  ]);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <AnalyticsSectionHeading>
            SERBEST METİN YANITLARI
          </AnalyticsSectionHeading>
        </div>
        <FreeTextLimitControl
          isWordPaginationEnabled={isWordPaginationEnabled}
          limit={limit}
          onLimitChange={onLimitChange}
        />
      </div>
      {questions.length ? (
        <section className="grid gap-4">
          {questions.map((question, index) => (
            <FreeTextQuestionCard
              colorIndex={index}
              key={question.questionId}
              limit={limit}
              question={question}
            />
          ))}
        </section>
      ) : (
        <AnalyticsEmptyState
          description="Seçili segment veya unvan için bu döneme ait serbest metin yanıtı bulunmuyor."
          title="Henüz yanıt yok"
        />
      )}
      {limit === "all" && isFetchingNextWordPage ? (
        <p className="font-poppins text-sm font-medium text-[#0057FF]">
          Tüm yanıtlar yükleniyor…
        </p>
      ) : null}
      {limit === "all" && errorMessage ? (
        <p className="font-poppins text-sm font-medium text-[#B03A3A]">
          {errorMessage}
        </p>
      ) : null}
    </>
  );
}

function BalanceTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload: WeeklyExpectationBalanceItem }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0].payload;
  const tone =
    item.value > 0 ? "açık" : item.value < 0 ? "deneyimlenen fazla" : "dengede";

  return (
    <div className="rounded-2xl border border-[#171717]/10 bg-[#171717] px-4 py-3 text-white shadow-2xl">
      <p className="font-poppins text-xs uppercase tracking-[0.2em] text-white/55">
        {label}
      </p>
      <p
        className="mt-2 font-righteous text-3xl leading-none"
        style={{ color: item.value > 0 ? "#FF6B6B" : "#7AA4FF" }}
      >
        {formatWeeklyPp(item.value)}
      </p>
      <p className="mt-2 font-poppins text-sm text-white/70">{tone}</p>
    </div>
  );
}

function ExpectationBalanceChart({
  items,
  periodLabel,
}: {
  items: WeeklyExpectationBalanceItem[];
  periodLabel: string;
}) {
  const renderBalanceLabel = ({
    x,
    y,
    width,
    height,
    value,
  }: {
    x?: number | string;
    y?: number | string;
    width?: number | string;
    height?: number | string;
    value?: number | string;
  }) => {
    const numericX = Number(x);
    const numericY = Number(y);
    const numericWidth = Number(width);
    const numericHeight = Number(height || 0);
    const numericValue = Number(value);

    if (
      !Number.isFinite(numericX) ||
      !Number.isFinite(numericY) ||
      !Number.isFinite(numericWidth) ||
      !Number.isFinite(numericValue)
    ) {
      return null;
    }

    const barTop = Math.min(numericY, numericY + numericHeight);
    const labelY = barTop - 8;

    return (
      <text
        fill="#171717"
        fillOpacity={0.58}
        fontFamily="var(--font-poppins)"
        fontSize={12}
        fontWeight={700}
        textAnchor="middle"
        x={numericX + numericWidth / 2}
        y={labelY}
      >
        {formatWeeklyPp(numericValue)}
      </text>
    );
  };

  return (
    <AnalyticsCard>
      <AnalyticsSubheading dotColor={GAP_COLOR}>
        {`BEKLENTİ DENGESİ - ${periodLabel}`}
      </AnalyticsSubheading>
      {items.length ? (
        <div className="h-[380px]">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              data={items}
              margin={{ bottom: 8, left: 10, right: 18, top: 34 }}
            >
              <CartesianGrid
                stroke="#171717"
                strokeOpacity={0.08}
                vertical={false}
              />
              <XAxis
                axisLine={{ stroke: "#171717", strokeOpacity: 0.12 }}
                dataKey="label"
                interval={0}
                tick={{
                  fill: "#171717",
                  fillOpacity: 0.58,
                  fontFamily: "var(--font-poppins)",
                  fontSize: 12,
                  fontWeight: 600,
                }}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                tick={{
                  fill: "#171717",
                  fillOpacity: 0.5,
                  fontFamily: "var(--font-poppins)",
                  fontSize: 12,
                }}
                tickFormatter={(value: number) => `${value}pp`}
                tickLine={false}
                width={52}
              />
              <ReferenceLine stroke="#171717" strokeOpacity={0.22} y={0} />
              <Tooltip
                content={<BalanceTooltip />}
                cursor={{ fill: "#171717", opacity: 0.04 }}
              />
              <Bar dataKey="value" name="Denge" radius={[10, 10, 10, 10]}>
                {items.map((item) => (
                  <Cell
                    fill={item.value > 0 ? GAP_COLOR : SURPLUS_COLOR}
                    key={item.id}
                  />
                ))}
                <LabelList content={renderBalanceLabel} dataKey="value" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyInlineState>Beklenti dengesi verisi bulunamadı</EmptyInlineState>
      )}
      {items.length ? (
        <div className="mt-5 flex flex-wrap gap-4 font-poppins text-sm font-semibold text-[#171717]/58">
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#B03A3A]" />
            Açık: istenen &gt; deneyimlenen
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#145AF2]" />
            Deneyimlenen fazla
          </span>
        </div>
      ) : null}
    </AnalyticsCard>
  );
}

function buildParticipationChartData(series: WeeklyParticipationSeries[]) {
  return WEEKLY_PARTICIPATION_DAYS.map((day) => {
    const row: Record<string, string | number> = { day };

    series.forEach((item) => {
      row[item.id] = item.days.find((point) => point.day === day)?.value || 0;
    });

    return row;
  });
}

function ParticipationTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-[#171717]/10 bg-[#171717] px-4 py-3 text-white shadow-2xl">
      <p className="font-poppins text-xs uppercase tracking-[0.2em] text-white/55">
        {label}
      </p>
      <div className="mt-3 space-y-2">
        {payload.map((entry) => (
          <div
            className="flex items-center justify-between gap-8 font-poppins text-sm"
            key={entry.name}
          >
            <span className="text-white/70">{entry.name}</span>
            <span
              className="font-righteous text-2xl leading-none"
              style={{ color: entry.color }}
            >
              {formatWeeklyCount(entry.value || 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function renderParticipationValueLabel({
  x,
  y,
  width,
  value,
}: {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  value?: number | string;
}) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return null;
  }

  const numericX = Number(x || 0);
  const numericY = Number(y || 0);
  const numericWidth = Number(width || 0);

  return (
    <text
      fill="#171717"
      fillOpacity={0.5}
      fontFamily="var(--font-poppins)"
      fontSize={12}
      fontWeight={700}
      textAnchor="middle"
      x={numericX + numericWidth / 2}
      y={numericY - 8}
    >
      {formatWeeklyCount(numericValue)}
    </text>
  );
}

function ParticipationChart({
  series,
  weekFilter,
}: {
  series: WeeklyParticipationSeries[];
  weekFilter: IsYatirimWeekFilter;
}) {
  const chartData = buildParticipationChartData(series);
  const weekStartBySeriesId = useMemo(() => {
    const starts = new Map<string, Date>();

    if (weekFilter.mode === "last_4_weeks") {
      series.forEach((item) => {
        const weekStart = item.weekStartDate
          ? parseUtcIsoDate(item.weekStartDate)
          : null;

        if (weekStart) {
          starts.set(item.id, weekStart);
        }
      });
    }

    return starts;
  }, [series, weekFilter.mode]);

  return (
    <AnalyticsCard>
      <AnalyticsSubheading dotColor="#0057FF">
        GÜNLÜK KATILIM
      </AnalyticsSubheading>
      {series.length ? (
        <div className="h-[360px]">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              barCategoryGap="28%"
              barGap={6}
              data={chartData}
              margin={{ bottom: 8, left: 8, right: 28, top: 28 }}
            >
              <CartesianGrid
                stroke="#171717"
                strokeOpacity={0.08}
                vertical={false}
              />
              <XAxis
                axisLine={{ stroke: "#171717", strokeOpacity: 0.12 }}
                dataKey="day"
                tick={{
                  fill: "#171717",
                  fillOpacity: 0.58,
                  fontFamily: "var(--font-poppins)",
                  fontSize: 13,
                  fontWeight: 600,
                }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tick={{
                  fill: "#171717",
                  fillOpacity: 0.5,
                  fontFamily: "var(--font-poppins)",
                  fontSize: 12,
                }}
                tickLine={false}
                width={42}
              />
              <Tooltip
                content={<ParticipationTooltip />}
                cursor={{ fill: "#171717", opacity: 0.04 }}
              />
              <Legend
                align="right"
                iconSize={12}
                iconType="square"
                verticalAlign="top"
                wrapperStyle={{
                  fontFamily: "var(--font-poppins)",
                  fontSize: 13,
                  fontWeight: 700,
                  paddingBottom: 10,
                  top: -2,
                }}
              />
              {series.map((item, index) => {
                const color =
                  PARTICIPATION_COLORS[index % PARTICIPATION_COLORS.length];
                return (
                  <Bar
                    dataKey={item.id}
                    fill={color}
                    key={item.id}
                    maxBarSize={34}
                    name={
                      weekStartBySeriesId.has(item.id)
                        ? getWeekCode(weekStartBySeriesId.get(item.id) as Date)
                        : extractWeekLegendLabel(item.label) || item.label
                    }
                    radius={[8, 8, 0, 0]}
                  >
                    <LabelList
                      content={renderParticipationValueLabel}
                      dataKey={item.id}
                    />
                  </Bar>
                );
              })}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyInlineState>Katılım verisi bulunamadı</EmptyInlineState>
      )}
    </AnalyticsCard>
  );
}

function WeeklySummaryTable({ rows }: { rows: WeeklyTableRow[] }) {
  return (
    <AnalyticsCard>
      <AnalyticsSubheading dotColor="#AD7A00">
        HAFTALIK DEĞİŞİM ÖZETİ
      </AnalyticsSubheading>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse font-poppins text-sm">
            <thead>
              <tr className="border-b border-[#171717]/10 text-left text-xs font-semibold uppercase tracking-[0.18em] text-[#171717]/48">
                <th className="pb-3 pr-4">Duygu</th>
                <th className="pb-3 pr-4">Deneyim</th>
                <th className="pb-3 pr-4">Değişim</th>
                <th className="pb-3 pr-4">İstek</th>
                <th className="pb-3 pr-4">Denge</th>
                <th className="pb-3">Trend</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isGap = (row.balance || 0) > 0;
                const isSurplus = (row.balance || 0) < 0;

                return (
                  <tr
                    className={`border-b border-[#171717]/5 last:border-0 ${
                      isGap ? "bg-[#B03A3A]/[0.035]" : ""
                    }`}
                    key={row.id}
                  >
                    <td className="py-4 pr-4 font-semibold text-[#171717]">
                      {row.feeling}
                    </td>
                    <td className="py-4 pr-4 font-semibold text-[#171717]/78">
                      {formatWeeklyPercent(row.experienced)}
                    </td>
                    <td
                      className={`py-4 pr-4 font-semibold ${
                        (row.change || 0) > 0
                          ? "text-[#2E7D32]"
                          : (row.change || 0) < 0
                            ? "text-[#B03A3A]"
                            : "text-[#171717]/42"
                      }`}
                    >
                      {formatWeeklyPp(row.change)}
                    </td>
                    <td className="py-4 pr-4 font-semibold text-[#171717]/78">
                      {formatWeeklyPercent(row.desired)}
                    </td>
                    <td
                      className={`py-4 pr-4 font-semibold ${
                        isGap
                          ? "text-[#B03A3A]"
                          : isSurplus
                            ? "text-[#2E7D32]"
                            : "text-[#171717]/42"
                      }`}
                    >
                      {row.balance === null
                        ? "-"
                        : `${formatWeeklyPp(row.balance)} · ${
                            isGap
                              ? "açık"
                              : isSurplus
                                ? "deneyimlenen fazla"
                                : "dengede"
                          }`}
                    </td>
                    <td className="py-4 font-semibold text-[#171717]/58">
                      {row.trend || "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyInlineState>Tablo verisi bulunamadı</EmptyInlineState>
      )}
    </AnalyticsCard>
  );
}

export default function IsYatirimWeeklyDashboard({
  response,
  previousParticipationResponse,
  selectedSegment,
  weekFilter,
  dailyToken,
  weeklyToken,
  selectedUnvan,
  isUnvanComparisonEnabled,
  isLoading,
  isUpdating,
  latestAvailableWeekStart,
  errorMessage,
  isWordPaginationEnabled,
  isFetchingNextWordPage,
  wordPaginationErrorMessage,
  onSegmentSelect,
  onUnvanSelect,
  onWeekFilterChange,
  onLoadMoreWords,
}: WeeklyDashboardProps) {
  const [freeTextLimit, setFreeTextLimit] = useState<
    WeeklyFreeTextResponseLimit | "all"
  >(10);
  const displayedFreeTextLimit =
    !isWordPaginationEnabled && freeTextLimit === "all" ? 10 : freeTextLimit;

  useEffect(() => {
    if (!isWordPaginationEnabled && freeTextLimit === "all") {
      setFreeTextLimit(10);
    }
  }, [freeTextLimit, isWordPaginationEnabled]);
  const activeSegment =
    selectedSegment || response?.meta.selectedSegmentId || "all";
  const activeUnvan = selectedUnvan;
  const canShowUnvanTabs =
    isUnvanComparisonEnabled && Boolean(response?.meta.unvans.length);
  const displayResponse = useMemo(
    () =>
      isUnvanComparisonEnabled && selectedUnvan && response?.selectedUnvan
        ? {
            ...response,
            selectedSegment: response.selectedUnvan,
          }
        : response,
    [isUnvanComparisonEnabled, response, selectedUnvan],
  );
  const previousDisplayResponse = useMemo(
    () =>
      isUnvanComparisonEnabled &&
      selectedUnvan &&
      previousParticipationResponse?.selectedUnvan
        ? {
            ...previousParticipationResponse,
            selectedSegment: previousParticipationResponse.selectedUnvan,
          }
        : previousParticipationResponse,
    [isUnvanComparisonEnabled, previousParticipationResponse, selectedUnvan],
  );
  const periodLabel = response?.meta.periodLabel || "Dönem yükleniyor";
  const questionModel = displayResponse
    ? displayResponse.meta.questionModel ||
      getIsYatirimWeeklyQuestionModel({
        weekFilter: displayResponse.meta.weekFilter,
        recognitionQuestions:
          displayResponse.selectedSegment.recognitionQuestions,
      })
    : "legacy";
  const comparisonLegendLabels = useMemo(
    () => getComparisonLegendLabels(response),
    [response],
  );
  const participationSeries = useMemo(() => {
    if (!response) {
      return [];
    }

    const activeResponse = displayResponse || response;
    const mode = activeResponse.meta.weekFilter.mode;
    const isMultiWeek = mode === "last_4_weeks";

    if (!isMultiWeek) {
      const currentSeries = {
        id: "current",
        label: activeResponse.meta.periodLabel || "Seçili dönem",
        days: activeResponse.selectedSegment.participation.days,
      };
      const previousParticipationDays =
        previousDisplayResponse?.selectedSegment?.participation?.days || [];
      const previousSeries = previousParticipationDays.length
        ? [
            {
              id: "previous",
              label:
                previousDisplayResponse?.meta.periodLabel || "Önceki dönem",
              days: previousParticipationDays,
            },
          ]
        : [];

      return [...previousSeries, currentSeries];
    }

    return activeResponse.selectedSegment.participation.weeklySeries.length
      ? activeResponse.selectedSegment.participation.weeklySeries
      : activeResponse.selectedSegment.weeklySeries;
  }, [displayResponse, previousDisplayResponse, response]);

  return (
    <AnalyticsDashboardPageShell>
      <AnalyticsDashboardBody>
        <WeeklyHeader
          isUpdating={isUpdating}
          latestAvailableWeekStart={latestAvailableWeekStart}
          onWeekFilterChange={onWeekFilterChange}
          response={response}
          selectedSegment={activeSegment}
          selectedUnvan={activeUnvan}
          dailyToken={dailyToken}
          isUnvanComparisonEnabled={isUnvanComparisonEnabled}
          weeklyToken={weeklyToken}
          weekFilter={weekFilter}
        />

        {response?.meta.segments.length ? (
          <>
            <SegmentTabs
              onSegmentSelect={onSegmentSelect}
              segments={response.meta.segments}
              selectedSegment={selectedUnvan ? "" : activeSegment}
            />
            {canShowUnvanTabs ? (
              <UnvanTabs
                onUnvanSelect={onUnvanSelect}
                selectedUnvan={activeUnvan}
                unvans={response.meta.unvans}
              />
            ) : null}
          </>
        ) : null}

        {isLoading || isUpdating ? (
          <AnalyticsLoadingState />
        ) : errorMessage ? (
          <AnalyticsErrorState message={errorMessage} />
        ) : displayResponse ? (
          <>
            {questionModel === "legacy" ? (
              <>
                <KpiGrid response={displayResponse} />

                <AnalyticsSectionHeading>
                  DUYGU DAĞILIMI
                </AnalyticsSectionHeading>
                <section className="grid gap-4 xl:grid-cols-2">
                  <VerticalComparisonChart
                    currentLabel={comparisonLegendLabels.current}
                    dotColor="#0057FF"
                    items={displayResponse.selectedSegment.experiencedFeelings}
                    previousLabel={comparisonLegendLabels.previous}
                    title={`DENEYİMLENEN DUYGULAR - ${periodLabel}`}
                  />
                  <VerticalComparisonChart
                    currentLabel={comparisonLegendLabels.current}
                    dotColor="#985DF8"
                    items={displayResponse.selectedSegment.desiredFeelings}
                    previousLabel={comparisonLegendLabels.previous}
                    title={`İSTENEN DUYGULAR - ${periodLabel}`}
                  />
                </section>

                <AnalyticsSectionHeading>
                  BEKLENTİ VE KATILIM
                </AnalyticsSectionHeading>
                <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
                  <ExpectationBalanceChart
                    items={displayResponse.selectedSegment.expectationBalance}
                    periodLabel={periodLabel}
                  />
                  <ParticipationChart
                    series={participationSeries}
                    weekFilter={displayResponse.meta.weekFilter}
                  />
                </section>

                <AnalyticsSectionHeading>ÖZET</AnalyticsSectionHeading>
                <WeeklySummaryTable
                  rows={displayResponse.selectedSegment.table.rows}
                />
              </>
            ) : (
              <>
                <ParticipantKpiGrid response={displayResponse} />

                {displayResponse.meta.questionSet === "feed_forward" ? (
                  <FeedForwardQuestionsSection
                    periodLabel={periodLabel}
                    questions={displayResponse.selectedSegment.recognitionQuestions}
                    showNoFeedback={false}
                  />
                ) : questionModel === "mixed" &&
                  displayResponse.selectedSegment.weeklySeries.some(
                    (week) => week.questionSet === "feed_forward",
                  ) ? (
                  displayResponse.selectedSegment.weeklySeries.map((week) => (
                    <Fragment key={week.weekStartDate || week.id}>
                      {week.questionSet === "feed_forward" ? (
                        <FeedForwardQuestionsSection
                          periodLabel={week.label}
                          questions={week.recognitionQuestions || []}
                        />
                      ) : week.recognitionQuestions?.length ? (
                        <>
                          <AnalyticsSectionHeading>{week.label}</AnalyticsSectionHeading>
                          <RecognitionQuestionsSection
                            questions={week.recognitionQuestions}
                          />
                        </>
                      ) : week.freeTextQuestions?.length ? (
                        <>
                          <AnalyticsSectionHeading>{week.label}</AnalyticsSectionHeading>
                          <FreeTextQuestionsSection
                            errorMessage={null}
                            isFetchingNextWordPage={false}
                            isWordPaginationEnabled={false}
                            limit={displayedFreeTextLimit}
                            onLoadMore={onLoadMoreWords}
                            onLimitChange={setFreeTextLimit}
                            questions={week.freeTextQuestions}
                          />
                        </>
                      ) : null}
                    </Fragment>
                  ))
                ) : questionModel === "likert" ? (
                  <RecognitionQuestionsSection
                    questions={displayResponse.selectedSegment.recognitionQuestions}
                  />
                ) : questionModel === "free_text" ? (
                  <FreeTextQuestionsSection
                    errorMessage={wordPaginationErrorMessage}
                    isFetchingNextWordPage={isFetchingNextWordPage}
                    isWordPaginationEnabled={isWordPaginationEnabled}
                    limit={displayedFreeTextLimit}
                    onLoadMore={onLoadMoreWords}
                    onLimitChange={setFreeTextLimit}
                    questions={displayResponse.selectedSegment.freeTextQuestions}
                  />
                ) : (
                  <AnalyticsEmptyState
                    description="Seçilen dönem hem eski duygu sorularını hem yeni takdir sorularını içeriyor. Sonuçlar tek bir metrikte birleştirilmedi."
                    title="Soru seti bu aralıkta değişti"
                  />
                )}

                <AnalyticsSectionHeading>KATILIM</AnalyticsSectionHeading>
                <section className="grid gap-4">
                  <ParticipationChart
                    series={participationSeries}
                    weekFilter={displayResponse.meta.weekFilter}
                  />
                </section>
              </>
            )}
          </>
        ) : (
          <AnalyticsEmptyState
            description="İş Yatırım haftalık dashboard'u canlı backend verisiyle çalışır."
            title="Dashboard verisi bekleniyor"
          />
        )}
      </AnalyticsDashboardBody>
    </AnalyticsDashboardPageShell>
  );
}
