export const IS_YATIRIM_WEEKLY_CLIENT = "is-yatirim";
export const IS_YATIRIM_WEEKLY_COMPETENCY_ID =
  "6fbe460b-6143-4ca9-8bb0-634a12618332";
export const IS_YATIRIM_FEED_FORWARD_FIRST_QUESTION_ID =
  "37f4b3fd-e61c-4003-bc63-9cb8a3a557c4";
const feedForwardQuestionIds = new Set([
  IS_YATIRIM_FEED_FORWARD_FIRST_QUESTION_ID,
  "4da4ca40-c80e-43ae-b747-455b0b02fc9a",
  "45d016b2-a14a-4c8a-b166-b636d802f037",
]);

function isFeedForwardQuestionSet(questions: WeeklyRecognitionQuestion[]) {
  return (
    questions.length > 0 &&
    questions.every((question) => feedForwardQuestionIds.has(question.questionId))
  );
}
export const DEFAULT_IS_YATIRIM_WEEKLY_SEGMENT = "all";
export const DEFAULT_IS_YATIRIM_WEEK_MODE = "last_week";
export const IS_YATIRIM_WEEKLY_PICKER_MIN_DATE = "2026-05-20";
export const IS_YATIRIM_WEEKLY_PICKER_MIN_WEEK_START_DATE = "2026-05-18";
export const IS_YATIRIM_WEEKLY_EXCLUDED_WEEK_START_DATES = [
  "2026-05-25",
] as const;
export const IS_YATIRIM_WEEKLY_LIKERT_CUTOVER_WEEK = "2026-07-06";
export const IS_YATIRIM_WEEKLY_FREE_TEXT_CUTOVER_WEEK = "2026-08-03";
export const IS_YATIRIM_WEEKLY_WORD_PAGINATION_QUERY_PARAM =
  "isWeeklyWordPagination";
export const IS_YATIRIM_WEEKLY_WORDS_PAGE_SIZE = 50;

export const IS_YATIRIM_WEEKLY_ROUTE = "/is-yatirim/weekly-dashboard";
export const IS_YATIRIM_DAILY_ROUTE = "/is-yatirim/leadership-dashboard";

export const WEEKLY_PARTICIPATION_DAYS = [
  "Cuma",
  "Cumartesi",
  "Pazar",
  "Pazartesi",
] as const;

export type IsYatirimWeekMode =
  | "this_week"
  | "last_week"
  | "last_4_weeks"
  | "week";

export type IsYatirimWeekFilter = {
  mode: IsYatirimWeekMode;
  weekStartDate?: string;
  startWeek?: string;
  endWeek?: string;
  startDate?: string;
  endDate?: string;
  label?: string;
  periodLabel?: string;
  weekLabel?: string;
};

export function getIsYatirimWeeklyDashboardQueryKey({
  scope,
  segment,
  unvan,
  token,
  weekFilter,
  isWordPaginationEnabled = false,
}: {
  scope: "dashboard" | "previousParticipation";
  segment: string;
  unvan: string;
  token: string;
  weekFilter?: IsYatirimWeekFilter;
  isWordPaginationEnabled?: boolean;
}) {
  return [
    scope === "dashboard"
      ? "isYatirimWeeklyDashboard"
      : "isYatirimWeeklyDashboardPreviousParticipation",
    segment,
    unvan,
    token,
    weekFilter?.mode || "",
    weekFilter?.weekStartDate || "",
    weekFilter?.startWeek || "",
    weekFilter?.endWeek || "",
    isWordPaginationEnabled,
  ] as const;
}

export type WeeklySegmentOption = {
  id: string;
  label: string;
  type?: string;
  respondentCount?: number;
  targetEmployeeCount?: number;
};

export type WeeklyUnvanOption = WeeklySegmentOption;

export type WeeklyCategory = {
  id: string;
  label: string;
  shortLabel?: string;
};

export type WeeklyKpiMetric = {
  label: string;
  value: number | string;
  subtitle: string;
  delta?: number;
  deltaUnit?: "pp" | "percent";
  deltaLabel?: string;
};

export type WeeklyDashboardKpis = {
  participant: WeeklyKpiMetric;
  noneOnly: WeeklyKpiMetric;
  topExpectationGap: WeeklyKpiMetric;
};

export type WeeklyFeelingBarItem = {
  id: string;
  label: string;
  current: number;
  previous: number;
  delta?: number;
};

export type WeeklyExpectationBalanceItem = {
  id: string;
  label: string;
  value: number;
  previous?: number;
  trend?: number;
};

export type WeeklyParticipationDay = {
  day: (typeof WEEKLY_PARTICIPATION_DAYS)[number];
  value: number;
};

export type WeeklyParticipationSeries = {
  id: string;
  label: string;
  weekStartDate?: string;
  days: WeeklyParticipationDay[];
  recognitionQuestions?: WeeklyRecognitionQuestion[];
  questionSet?: "feed_forward";
  freeTextQuestions?: WeeklyFreeTextQuestion[];
};

export type WeeklyParticipation = {
  days: WeeklyParticipationDay[];
  weeklySeries: WeeklyParticipationSeries[];
};

export type WeeklyTableRow = {
  id: string;
  feeling: string;
  experienced: number | null;
  change: number | null;
  desired: number | null;
  balance: number | null;
  trend: string;
};

export type WeeklyRecognitionDistributionItem = {
  score: number;
  label: string;
  respondentCount: number;
  percentage: number;
};

export type WeeklyRecognitionQuestion = {
  id: string;
  questionId: string;
  questionText: string;
  respondentCount: number;
  averageScore: number;
  positiveRate: number;
  distribution: Record<string, WeeklyRecognitionDistributionItem>;
  noFeedback?: { respondentCount: number; percentage: number };
};

export type WeeklyFreeTextResponse = {
  text: string;
  count: number;
};

export type WeeklyFreeTextPagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
};

export const WEEKLY_FREE_TEXT_RESPONSE_LIMITS = [10, 20, 30, 40] as const;

export type WeeklyFreeTextResponseLimit =
  (typeof WEEKLY_FREE_TEXT_RESPONSE_LIMITS)[number];

export function getLimitedWeeklyFreeTextResponses(
  responses: WeeklyFreeTextResponse[],
  limit: WeeklyFreeTextResponseLimit,
) {
  return responses.slice(0, limit);
}

export type WeeklyFreeTextQuestion = {
  questionId: string;
  questionText: string;
  respondentCount: number;
  uniqueAnswerCount: number;
  responses: WeeklyFreeTextResponse[];
  pagination?: WeeklyFreeTextPagination;
};

export function normalizeIsYatirimWeeklyWordPaginationFlag(
  value: string | null | undefined,
) {
  return value?.trim().toLowerCase() !== "false";
}

export function isSingleIsYatirimCalendarWeek(
  weekFilter: IsYatirimWeekFilter | undefined,
) {
  return Boolean(weekFilter && weekFilter.mode !== "last_4_weeks");
}

export function applyIsYatirimWeeklyWordPaginationToSearchParams(
  searchParams: URLSearchParams,
  {
    isFeatureEnabled,
    weekFilter,
    page,
  }: {
    isFeatureEnabled: boolean;
    weekFilter: IsYatirimWeekFilter | undefined;
    page: number;
  },
) {
  searchParams.delete("unlimited");
  searchParams.delete("wordsPage");
  searchParams.delete("wordsPageSize");

  if (!isFeatureEnabled || !isSingleIsYatirimCalendarWeek(weekFilter)) {
    return;
  }

  searchParams.set("unlimited", "true");
  searchParams.set("wordsPage", `${Math.max(1, Math.floor(page))}`);
  searchParams.set("wordsPageSize", `${IS_YATIRIM_WEEKLY_WORDS_PAGE_SIZE}`);
}

export type IsYatirimWeeklyQuestionModel =
  | "legacy"
  | "likert"
  | "free_text"
  | "mixed";

export type WeeklyDashboardSegmentData = {
  kpis: WeeklyDashboardKpis;
  experiencedFeelings: WeeklyFeelingBarItem[];
  desiredFeelings: WeeklyFeelingBarItem[];
  expectationBalance: WeeklyExpectationBalanceItem[];
  recognitionQuestions: WeeklyRecognitionQuestion[];
  freeTextQuestions: WeeklyFreeTextQuestion[];
  participation: WeeklyParticipation;
  weeklySeries: WeeklyParticipationSeries[];
  table: {
    rows: WeeklyTableRow[];
  };
};

export type WeeklyDashboardResponse = {
  meta: {
    periodLabel: string;
    weekFilter: IsYatirimWeekFilter;
    previousWeekFilter?: IsYatirimWeekFilter;
    segments: WeeklySegmentOption[];
    unvans: WeeklyUnvanOption[];
    categories: WeeklyCategory[];
    selectedSegmentId: string;
    selectedUnvanId?: string | null;
    generatedAt: string;
    questionModel?: IsYatirimWeeklyQuestionModel;
    questionSet?: "feed_forward";
  };
  selectedSegment: WeeklyDashboardSegmentData;
  selectedUnvan?: WeeklyDashboardSegmentData | null;
};

function mergeWeeklyFreeTextQuestions(pages: WeeklyDashboardSegmentData[]) {
  const questions = new Map<string, WeeklyFreeTextQuestion>();

  for (const page of pages) {
    for (const question of page.freeTextQuestions) {
      const existing = questions.get(question.questionId);
      if (!existing) {
        questions.set(question.questionId, {
          ...question,
          responses: [...question.responses],
        });
        continue;
      }

      const responseKeys = new Set(
        existing.responses.map(
          (response) => `${response.text}\u0000${response.count}`,
        ),
      );
      existing.responses.push(
        ...question.responses.filter((response) => {
          const key = `${response.text}\u0000${response.count}`;
          if (responseKeys.has(key)) {
            return false;
          }
          responseKeys.add(key);
          return true;
        }),
      );
      existing.pagination = question.pagination || existing.pagination;
    }
  }

  return Array.from(questions.values());
}

function mergeWeeklyDashboardSegmentPages(
  first: WeeklyDashboardSegmentData,
  pages: WeeklyDashboardSegmentData[],
): WeeklyDashboardSegmentData {
  return {
    ...first,
    freeTextQuestions: mergeWeeklyFreeTextQuestions(pages),
  };
}

export function mergeIsYatirimWeeklyWordPages(
  pages: WeeklyDashboardResponse[],
) {
  const first = pages[0];
  if (!first) {
    return undefined;
  }

  const segmentPages = pages.map((page) => page.selectedSegment);
  const unvanPages = pages
    .map((page) => page.selectedUnvan)
    .filter((segment): segment is WeeklyDashboardSegmentData =>
      Boolean(segment),
    );

  return {
    ...first,
    selectedSegment: mergeWeeklyDashboardSegmentPages(
      first.selectedSegment,
      segmentPages,
    ),
    selectedUnvan: first.selectedUnvan
      ? mergeWeeklyDashboardSegmentPages(first.selectedUnvan, unvanPages)
      : first.selectedUnvan,
  };
}

export function getIsYatirimWeeklyWordNextPage(
  response: WeeklyDashboardResponse | undefined,
) {
  if (!response) {
    return undefined;
  }

  const questions = [
    ...response.selectedSegment.freeTextQuestions,
    ...(response.selectedUnvan?.freeTextQuestions || []),
  ];
  const pages = questions
    .map((question) => question.pagination)
    .filter((pagination): pagination is WeeklyFreeTextPagination =>
      Boolean(pagination),
    );

  if (!pages.some((pagination) => pagination.hasNextPage)) {
    return undefined;
  }

  return Math.max(...pages.map((pagination) => pagination.page)) + 1;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function asObject(value: unknown): Record<string, any> {
  return value && typeof value === "object"
    ? (value as Record<string, any>)
    : {};
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const normalized = Number(
      value.replace("%", "").replace("pp", "").replace(",", "."),
    );
    return Number.isFinite(normalized) ? normalized : fallback;
  }

  return fallback;
}

function asNullableNumber(value: unknown) {
  if (value === null || value === undefined || value === "" || value === "-") {
    return null;
  }

  return asNumber(value);
}

function asArray<T>(
  value: unknown,
  mapper: (item: unknown, index: number) => T,
): T[] {
  return Array.isArray(value) ? value.map(mapper) : [];
}

function parseIsoDate(value: string) {
  if (!ISO_DATE_PATTERN.test(value)) {
    return null;
  }

  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function formatIsoDate(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function getMondayForIsoDate(value: string) {
  const date = parseIsoDate(value);

  if (!date) {
    return "";
  }

  const dayOffset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayOffset);
  return formatIsoDate(date);
}

export function normalizeIsYatirimWeeklySegment(
  value: string | null | undefined,
) {
  const segment = value?.trim();
  return segment || DEFAULT_IS_YATIRIM_WEEKLY_SEGMENT;
}

export function normalizeIsYatirimWeeklyToken(
  value: string | null | undefined,
) {
  return value?.trim() || "";
}

export function isIsYatirimExcludedWeeklyStartDate(
  value: string | null | undefined,
) {
  return IS_YATIRIM_WEEKLY_EXCLUDED_WEEK_START_DATES.includes(
    (value ||
      "") as (typeof IS_YATIRIM_WEEKLY_EXCLUDED_WEEK_START_DATES)[number],
  );
}

export function getResolvedIsYatirimWeekStart(
  weekFilter: IsYatirimWeekFilter | null | undefined,
) {
  return getMondayForIsoDate(
    weekFilter?.startWeek || weekFilter?.weekStartDate || "",
  );
}

export function isIsYatirimWeekStartSelectable(
  weekStartDate: string,
  latestAvailableWeekStart: string,
) {
  const normalizedWeekStart = getMondayForIsoDate(weekStartDate);
  const normalizedLatestWeekStart = getMondayForIsoDate(
    latestAvailableWeekStart,
  );

  return Boolean(
    normalizedWeekStart &&
      normalizedLatestWeekStart &&
      normalizedWeekStart <= normalizedLatestWeekStart &&
      normalizedWeekStart >= IS_YATIRIM_WEEKLY_PICKER_MIN_WEEK_START_DATE &&
      !isIsYatirimExcludedWeeklyStartDate(normalizedWeekStart),
  );
}

export function normalizeIsYatirimWeekMode(
  value: string | null | undefined,
): IsYatirimWeekMode {
  const normalized = value?.trim();

  if (
    normalized === "last_week" ||
    normalized === "last_4_weeks" ||
    normalized === "week" ||
    normalized === "this_week"
  ) {
    return normalized;
  }

  return DEFAULT_IS_YATIRIM_WEEK_MODE;
}

export function normalizeIsYatirimWeekFilter({
  weekMode,
  weekStartDate,
}: {
  weekMode?: string | null;
  weekStartDate?: string | null;
}): IsYatirimWeekFilter {
  const mode = normalizeIsYatirimWeekMode(weekMode);

  if (mode !== "week") {
    return { mode };
  }

  const normalizedWeekStartDate = getMondayForIsoDate(
    weekStartDate?.trim() || "",
  );

  if (!normalizedWeekStartDate) {
    return { mode: DEFAULT_IS_YATIRIM_WEEK_MODE };
  }

  if (isIsYatirimExcludedWeeklyStartDate(normalizedWeekStartDate)) {
    return { mode: DEFAULT_IS_YATIRIM_WEEK_MODE };
  }

  return {
    mode,
    weekStartDate:
      normalizedWeekStartDate < IS_YATIRIM_WEEKLY_PICKER_MIN_WEEK_START_DATE
        ? IS_YATIRIM_WEEKLY_PICKER_MIN_WEEK_START_DATE
        : normalizedWeekStartDate,
  };
}

function getCurrentIsoDate() {
  const now = new Date();
  return formatIsoDate(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
  );
}

export function getCurrentIsYatirimWeekStart(
  todayIsoDate = getCurrentIsoDate(),
) {
  return getMondayForIsoDate(todayIsoDate);
}

function addDaysToIsoDate(value: string, days: number) {
  const date = parseIsoDate(value);

  if (!date) {
    return "";
  }

  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

export function getIsYatirimPresetWeekStart(
  mode: Extract<IsYatirimWeekMode, "this_week" | "last_week">,
  latestAvailableWeekStart: string,
) {
  const activeWeekStart = getMondayForIsoDate(latestAvailableWeekStart);

  if (!activeWeekStart || mode === "this_week") {
    return activeWeekStart;
  }

  let previousWeekStart = addDaysToIsoDate(activeWeekStart, -7);

  while (
    previousWeekStart &&
    isIsYatirimExcludedWeeklyStartDate(previousWeekStart)
  ) {
    previousWeekStart = addDaysToIsoDate(previousWeekStart, -7);
  }

  return previousWeekStart;
}

export function getIsYatirimWeekBadgeLabel(
  weekStartDate: string,
  latestAvailableWeekStart: string,
) {
  const normalizedWeekStart = getMondayForIsoDate(weekStartDate);
  const activeWeekStart = getIsYatirimPresetWeekStart(
    "this_week",
    latestAvailableWeekStart,
  );

  if (!normalizedWeekStart || !activeWeekStart) {
    return null;
  }

  if (normalizedWeekStart === activeWeekStart) {
    return "Bu Hafta" as const;
  }

  if (
    normalizedWeekStart ===
    getIsYatirimPresetWeekStart("last_week", latestAvailableWeekStart)
  ) {
    return "Geçen Hafta" as const;
  }

  return null;
}

function getIncludedWeekStartsEndingAt(value: string, count: number) {
  const weekStarts: string[] = [];

  for (
    let cursor = getMondayForIsoDate(value);
    cursor && weekStarts.length < count;
    cursor = addDaysToIsoDate(cursor, -7)
  ) {
    if (!isIsYatirimExcludedWeeklyStartDate(cursor)) {
      weekStarts.unshift(cursor);
    }
  }

  return weekStarts;
}

export function getIsYatirimWeeklyQuestionModel({
  weekFilter,
  recognitionQuestions = [],
  todayIsoDate = getCurrentIsoDate(),
}: {
  weekFilter: IsYatirimWeekFilter;
  recognitionQuestions?: WeeklyRecognitionQuestion[];
  todayIsoDate?: string;
}): IsYatirimWeeklyQuestionModel {
  const currentWeekStart = getMondayForIsoDate(todayIsoDate);

  if (weekFilter.mode === "last_4_weeks") {
    const rangeEndWeekStart =
      getMondayForIsoDate(weekFilter.endWeek || "") || currentWeekStart;
    const selectedWeekStarts = getIncludedWeekStartsEndingAt(
      rangeEndWeekStart,
      4,
    );
    const hasFreeTextWeek = selectedWeekStarts.some(
      (weekStart) => weekStart >= IS_YATIRIM_WEEKLY_FREE_TEXT_CUTOVER_WEEK,
    );
    if (hasFreeTextWeek) {
      return "free_text";
    }
    const hasLegacyWeek = selectedWeekStarts.some(
      (weekStart) => weekStart < IS_YATIRIM_WEEKLY_LIKERT_CUTOVER_WEEK,
    );
    const hasLikertWeek = selectedWeekStarts.some(
      (weekStart) => weekStart >= IS_YATIRIM_WEEKLY_LIKERT_CUTOVER_WEEK,
    );

    if (hasLegacyWeek && hasLikertWeek) {
      return "mixed";
    }

    return hasLikertWeek ? "likert" : "legacy";
  }

  const selectedWeekStart =
    getResolvedIsYatirimWeekStart(weekFilter) ||
    (weekFilter.mode === "week"
      ? getMondayForIsoDate(weekFilter.weekStartDate || "")
      : weekFilter.mode === "last_week"
        ? addDaysToIsoDate(currentWeekStart, -7)
        : currentWeekStart);
  const hasLikertResponses = recognitionQuestions.some(
    (question) => question.respondentCount > 0,
  );

  if (selectedWeekStart >= IS_YATIRIM_WEEKLY_FREE_TEXT_CUTOVER_WEEK) {
    return "free_text";
  }

  return selectedWeekStart >= IS_YATIRIM_WEEKLY_LIKERT_CUTOVER_WEEK ||
    hasLikertResponses
    ? "likert"
    : "legacy";
}

export function applyIsYatirimWeekFilterToSearchParams(
  searchParams: URLSearchParams,
  weekFilter: IsYatirimWeekFilter,
) {
  if (weekFilter.mode === DEFAULT_IS_YATIRIM_WEEK_MODE) {
    searchParams.delete("weekMode");
    searchParams.delete("weekStartDate");
    return;
  }

  searchParams.set("weekMode", weekFilter.mode);

  if (weekFilter.mode === "week" && weekFilter.weekStartDate) {
    searchParams.set("weekStartDate", weekFilter.weekStartDate);
  } else {
    searchParams.delete("weekStartDate");
  }
}

function normalizeWeekFilterLike(
  value: unknown,
  fallback: IsYatirimWeekFilter,
) {
  const input = asObject(value);
  const startWeek = getMondayForIsoDate(
    asString(
      input.startWeek ||
        input.weekStartDate ||
        fallback.startWeek ||
        fallback.weekStartDate,
    ),
  );
  const endWeek = getMondayForIsoDate(
    asString(input.endWeek || fallback.endWeek || startWeek),
  );
  const normalized = normalizeIsYatirimWeekFilter({
    weekMode: asString(input.mode || input.weekMode, fallback.mode),
    weekStartDate: startWeek,
  });

  if (normalized.mode === "week" && !normalized.weekStartDate) {
    return fallback;
  }

  return {
    ...normalized,
    ...(startWeek
      ? {
          weekStartDate: startWeek,
          startWeek,
        }
      : {}),
    ...(endWeek ? { endWeek } : {}),
    ...(input.startDate ? { startDate: asString(input.startDate) } : {}),
    ...(input.endDate ? { endDate: asString(input.endDate) } : {}),
    ...(input.label ? { label: asString(input.label) } : {}),
    ...(input.periodLabel ? { periodLabel: asString(input.periodLabel) } : {}),
    ...(input.weekLabel ? { weekLabel: asString(input.weekLabel) } : {}),
  };
}

function normalizeSegmentOption(
  value: unknown,
  index: number,
): WeeklySegmentOption {
  const input = asObject(value);
  const id = asString(input.id || input.segmentId, index === 0 ? "all" : "");

  return {
    id: id || `segment-${index + 1}`,
    label: asString(
      input.label || input.segmentLabel || input.name,
      id || "Segment",
    ),
    ...(input.type ? { type: asString(input.type) } : {}),
    ...(input.respondentCount !== undefined
      ? { respondentCount: asNumber(input.respondentCount) }
      : {}),
    ...(input.targetEmployeeCount !== undefined
      ? { targetEmployeeCount: asNumber(input.targetEmployeeCount) }
      : {}),
  };
}

function normalizeCategory(value: unknown, index: number): WeeklyCategory {
  const input = asObject(value);
  const label = asString(
    input.label || input.name || value,
    `Kategori ${index + 1}`,
  );
  return {
    id: asString(
      input.id || input.category || input.categoryId || input.key,
      label,
    ),
    label,
    ...(input.shortLabel ? { shortLabel: asString(input.shortLabel) } : {}),
  };
}

function firstDefined(...values: unknown[]) {
  return values.find(
    (value) => value !== undefined && value !== null && value !== "",
  );
}

function normalizeKpiMetric(
  value: unknown,
  fallbackLabel: string,
): WeeklyKpiMetric {
  const input = asObject(value);
  const primitiveValue =
    typeof value === "string" || typeof value === "number" ? value : undefined;
  const metricValue = firstDefined(
    primitiveValue,
    input.value,
    input.percentage,
    input.rate,
    input.total,
    input.count,
    input.gap,
    input.gapPp,
    input.balancePp,
    input.pp,
  );
  const label = asString(
    input.label ||
      input.feeling ||
      input.emotion ||
      input.category ||
      input.name,
    fallbackLabel,
  );
  const subtitle = asString(
    input.subtitle ||
      input.description ||
      input.detail ||
      input.trendLabel ||
      (input.desiredPercentage !== undefined &&
      input.experiencedPercentage !== undefined
        ? `İstenen %${asNumber(input.desiredPercentage).toLocaleString("tr-TR")} · Deneyimlenen %${asNumber(input.experiencedPercentage).toLocaleString("tr-TR")}`
        : ""),
  );
  const percentageDelta = firstDefined(
    input.deltaPercentage,
    input.changePercentage,
    input.percentChange,
    input.percentageChange,
  );
  const pointDelta = firstDefined(
    input.delta,
    input.deltaPp,
    input.change,
    input.changePp,
  );
  const delta = firstDefined(percentageDelta, pointDelta);
  const previousTotal = firstDefined(input.previousTotal, input.previousCount);
  const fallbackDeltaLabel =
    delta === undefined && previousTotal !== undefined
      ? asNumber(previousTotal) === 0
        ? "Önceki hafta yok"
        : `Önceki hafta ${new Intl.NumberFormat("tr-TR").format(asNumber(previousTotal))}`
      : "";

  return {
    label,
    value:
      typeof metricValue === "string"
        ? metricValue
        : asNumber(metricValue, typeof value === "number" ? value : 0),
    subtitle,
    ...(delta !== undefined
      ? {
          delta: asNumber(delta),
          deltaUnit: percentageDelta !== undefined ? "percent" : "pp",
        }
      : {}),
    ...(input.deltaLabel || input.changeLabel || fallbackDeltaLabel
      ? {
          deltaLabel: asString(
            input.deltaLabel || input.changeLabel || fallbackDeltaLabel,
          ),
        }
      : {}),
  };
}

function normalizeChartItems(value: unknown): WeeklyFeelingBarItem[] {
  const input = asObject(value);
  const rawItems = Array.isArray(value)
    ? value
    : input.items || input.rows || input.data || input.categories || [];

  return asArray(rawItems, (item, index) => {
    const raw = asObject(item);
    const label = asString(
      raw.label || raw.feeling || raw.emotion || raw.category || raw.name,
      `Duygu ${index + 1}`,
    );

    return {
      id: asString(raw.id || raw.key || raw.categoryId, label),
      label,
      current: asNumber(
        firstDefined(
          raw.current,
          raw.currentValue,
          raw.currentPercent,
          raw.percentage,
          raw.rate,
          raw.value,
          raw.average,
        ),
      ),
      previous: asNumber(
        firstDefined(
          raw.previous,
          raw.previousValue,
          raw.previousPercent,
          raw.previousPercentage,
          raw.comparisonValue,
        ),
      ),
      ...(firstDefined(raw.delta, raw.deltaPp, raw.change, raw.changePp) !==
      undefined
        ? {
            delta: asNumber(
              firstDefined(raw.delta, raw.deltaPp, raw.change, raw.changePp),
            ),
          }
        : {}),
    };
  });
}

function normalizeExpectationBalance(
  value: unknown,
): WeeklyExpectationBalanceItem[] {
  const input = asObject(value);
  const rawItems = Array.isArray(value)
    ? value
    : input.items || input.rows || input.data || input.categories || [];

  return asArray(rawItems, (item, index) => {
    const raw = asObject(item);
    const label = asString(
      raw.label || raw.feeling || raw.emotion || raw.category || raw.name,
      `Duygu ${index + 1}`,
    );

    return {
      id: asString(raw.id || raw.key || raw.category || raw.categoryId, label),
      label,
      value: asNumber(
        firstDefined(
          raw.value,
          raw.balance,
          raw.balancePp,
          raw.gap,
          raw.difference,
          raw.current,
          raw.currentValue,
        ),
      ),
      ...(firstDefined(
        raw.previous,
        raw.previousValue,
        raw.previousBalancePp,
      ) !== undefined
        ? {
            previous: asNumber(
              firstDefined(
                raw.previous,
                raw.previousValue,
                raw.previousBalancePp,
              ),
            ),
          }
        : {}),
      ...(firstDefined(raw.deltaPp, raw.delta, raw.change) !== undefined
        ? { trend: asNumber(firstDefined(raw.deltaPp, raw.delta, raw.change)) }
        : {}),
    };
  });
}

function normalizeParticipationDay(
  value: unknown,
  fallbackDay: WeeklyParticipationDay["day"],
) {
  const input = asObject(value);
  return {
    day: normalizeParticipationDayLabel(
      input.day || input.label || input.name,
      fallbackDay,
    ),
    value: asNumber(
      firstDefined(
        input.value,
        input.count,
        input.total,
        input.respondentCount,
      ),
    ),
  };
}

function normalizeParticipationDayLabel(
  value: unknown,
  fallbackDay: WeeklyParticipationDay["day"],
): WeeklyParticipationDay["day"] {
  const normalized = asString(value).trim().toLocaleLowerCase("tr-TR");
  const match = WEEKLY_PARTICIPATION_DAYS.find(
    (day) => day.toLocaleLowerCase("tr-TR") === normalized,
  );
  return match || fallbackDay;
}

function sortFixedParticipationDays(days: WeeklyParticipationDay[]) {
  const dayMap = new Map(days.map((day) => [day.day, day.value]));

  return WEEKLY_PARTICIPATION_DAYS.map((day) => ({
    day,
    value: dayMap.get(day) || 0,
  }));
}

function normalizeParticipationSeries(
  value: unknown,
  index: number,
): WeeklyParticipationSeries {
  const input = asObject(value);
  const rawDays = input.days || input.data || input.points || [];
  const weekStartDate = asString(input.weekStart || input.weekStartDate);
  const days = sortFixedParticipationDays(
    asArray(rawDays, (dayItem, dayIndex) =>
      normalizeParticipationDay(
        dayItem,
        WEEKLY_PARTICIPATION_DAYS[dayIndex] || WEEKLY_PARTICIPATION_DAYS[0],
      ),
    ),
  );
  const recognitionQuestions = normalizeRecognitionQuestions(
    input.recognitionQuestions,
  );

  return {
    id: asString(input.id || input.key, `week-${index + 1}`),
    label: asString(
      input.label || input.name || input.weekLabel,
      `Hafta ${index + 1}`,
    ),
    ...(weekStartDate ? { weekStartDate } : {}),
    days,
    recognitionQuestions,
    ...(input.questionSet === "feed_forward" ||
    isFeedForwardQuestionSet(recognitionQuestions)
      ? { questionSet: "feed_forward" as const }
      : {}),
    ...(Array.isArray(input.freeTextQuestions)
      ? { freeTextQuestions: normalizeFreeTextQuestions(input.freeTextQuestions) }
      : {}),
  };
}

function hasParticipationSeriesData(series: WeeklyParticipationSeries) {
  const total = series.days.reduce((sum, day) => sum + day.value, 0);

  if (total <= 0) {
    return false;
  }

  return (
    !series.weekStartDate ||
    (series.weekStartDate >= IS_YATIRIM_WEEKLY_PICKER_MIN_WEEK_START_DATE &&
      !isIsYatirimExcludedWeeklyStartDate(series.weekStartDate))
  );
}

function normalizeParticipation(value: unknown): WeeklyParticipation {
  const input = asObject(value);
  const days = sortFixedParticipationDays(
    asArray(input.days, (dayItem, index) =>
      normalizeParticipationDay(dayItem, WEEKLY_PARTICIPATION_DAYS[index]),
    ),
  );
  const rawWeeklySeries = asArray(
    input.weeklySeries || input.series,
    normalizeParticipationSeries,
  );
  const weeklySeries = rawWeeklySeries.filter(hasParticipationSeriesData);

  return {
    days,
    weeklySeries: rawWeeklySeries.length
      ? weeklySeries
      : [{ id: "current", label: "Seçili dönem", days }],
  };
}

function normalizeTableRow(value: unknown, index: number): WeeklyTableRow {
  const input = asObject(value);
  const feeling = asString(
    input.feeling ||
      input.label ||
      input.emotion ||
      input.category ||
      input.name,
    `Duygu ${index + 1}`,
  );

  return {
    id: asString(input.id || input.key || input.categoryId, feeling),
    feeling,
    experienced: asNullableNumber(
      firstDefined(
        input.experienced,
        input.experience,
        input.experiencePercentage,
        input.currentExperience,
        input.averageExperience,
      ),
    ),
    change: asNullableNumber(
      firstDefined(
        input.change,
        input.delta,
        input.deltaPp,
        input.changePp,
        input.experienceChangePp,
      ),
    ),
    desired: asNullableNumber(
      firstDefined(
        input.desired,
        input.desiredPercentage,
        input.wanted,
        input.currentDesired,
        input.averageDesired,
      ),
    ),
    balance: asNullableNumber(
      firstDefined(
        input.balance,
        input.balancePp,
        input.gap,
        input.difference,
        input.averageBalance,
      ),
    ),
    trend: asString(
      asObject(input.trend).label ||
        input.trendLabel ||
        input.range ||
        input.balanceLabel,
    ),
  };
}

function getDistributionInput(
  distribution: unknown,
  score: number,
): Record<string, any> {
  if (Array.isArray(distribution)) {
    return asObject(
      distribution.find((item) => asNumber(asObject(item).score) === score),
    );
  }

  const distributionObject = asObject(distribution);
  return asObject(
    distributionObject[String(score)] || distributionObject[score],
  );
}

function normalizeRecognitionDistribution(
  value: unknown,
): Record<string, WeeklyRecognitionDistributionItem> {
  return [1, 2, 3, 4].reduce<Record<string, WeeklyRecognitionDistributionItem>>(
    (distribution, score) => {
      const input = getDistributionInput(value, score);
      const normalizedScore = asNumber(input.score, score);

      distribution[String(score)] = {
        score: normalizedScore || score,
        label: asString(input.label, `${score}`),
        respondentCount: asNumber(
          firstDefined(input.respondentCount, input.count, input.total),
        ),
        percentage: asNumber(
          firstDefined(input.percentage, input.rate, input.percent),
        ),
      };

      return distribution;
    },
    {},
  );
}

function normalizeRecognitionQuestion(
  value: unknown,
  index: number,
): WeeklyRecognitionQuestion {
  const input = asObject(value);
  const questionId = asString(input.questionId || input.question_id);
  const distribution = normalizeRecognitionDistribution(input.distribution);
  const noFeedback = asObject(input.noFeedback);
  const fallbackPositiveRate =
    (distribution["3"]?.percentage || 0) + (distribution["4"]?.percentage || 0);

  return {
    id: asString(
      input.id || input.key || questionId,
      `recognition-${index + 1}`,
    ),
    questionId,
    questionText: asString(
      input.questionText || input.question_text || input.label || input.title,
      `Soru ${index + 1}`,
    ),
    respondentCount: asNumber(
      firstDefined(input.respondentCount, input.count, input.total),
    ),
    averageScore: asNumber(firstDefined(input.averageScore, input.average)),
    positiveRate: asNumber(
      firstDefined(input.positiveRate, input.positivePercentage),
      fallbackPositiveRate,
    ),
    distribution,
    ...(questionId === IS_YATIRIM_FEED_FORWARD_FIRST_QUESTION_ID &&
    Object.keys(noFeedback).length
      ? {
          noFeedback: {
            respondentCount: asNumber(noFeedback.respondentCount),
            percentage: asNumber(noFeedback.percentage),
          },
        }
      : {}),
  };
}

function normalizeRecognitionQuestions(value: unknown) {
  return asArray(value, normalizeRecognitionQuestion);
}

function normalizeFreeTextResponse(value: unknown) {
  const input = asObject(value);

  return {
    text: asString(input.text || input.answer || input.value).trim(),
    count: asNumber(input.count || input.respondentCount || input.total),
  };
}

function normalizeFreeTextQuestion(
  value: unknown,
  index: number,
): WeeklyFreeTextQuestion {
  const input = asObject(value);
  const responses = asArray(
    input.responses || input.answers,
    normalizeFreeTextResponse,
  ).filter((response) => response.text && response.count > 0);
  const paginationInput = asObject(input.pagination);
  const hasPagination = Object.keys(paginationInput).length > 0;
  const pagination = hasPagination
    ? {
        page: Math.max(1, Math.floor(asNumber(paginationInput.page, 1))),
        pageSize: Math.max(
          1,
          Math.floor(asNumber(paginationInput.pageSize, responses.length || 1)),
        ),
        totalItems: Math.max(
          0,
          Math.floor(asNumber(paginationInput.totalItems, responses.length)),
        ),
        totalPages: Math.max(
          1,
          Math.floor(asNumber(paginationInput.totalPages, 1)),
        ),
        hasNextPage: paginationInput.hasNextPage === true,
      }
    : undefined;

  return {
    questionId: asString(
      input.questionId || input.question_id || input.id,
      `free-text-${index + 1}`,
    ),
    questionText: asString(
      input.questionText || input.question_text || input.label || input.title,
      `Soru ${index + 1}`,
    ),
    respondentCount: asNumber(
      input.respondentCount || input.answerCount || input.total,
    ),
    uniqueAnswerCount: asNumber(
      input.uniqueAnswerCount || input.uniqueCount,
      responses.length,
    ),
    responses,
    ...(pagination ? { pagination } : {}),
  };
}

function normalizeFreeTextQuestions(value: unknown) {
  return asArray(value, normalizeFreeTextQuestion);
}

function normalizeWeeklyDashboardSegmentData(
  value: unknown,
): WeeklyDashboardSegmentData {
  const input = asObject(value);
  const kpis = asObject(input.kpis);
  const participation = normalizeParticipation(input.participation);
  const weeklySeries = asArray(
    input.weeklySeries,
    normalizeParticipationSeries,
  );
  const recognitionQuestions = normalizeRecognitionQuestions(
    input.recognitionQuestions,
  );
  const periodRecognitionQuestions = normalizeRecognitionQuestions(
    asObject(input.period).recognitionQuestions,
  );
  const freeTextQuestions = normalizeFreeTextQuestions(input.freeTextQuestions);
  const periodFreeTextQuestions = normalizeFreeTextQuestions(
    asObject(input.period).freeTextQuestions,
  );

  return {
    kpis: {
      participant: normalizeKpiMetric(kpis.participant, "Katılımcı"),
      noneOnly: normalizeKpiMetric(kpis.noneOnly, "Hiçbiri"),
      topExpectationGap: normalizeKpiMetric(
        kpis.topExpectationGap,
        "Tek beklenti açığı",
      ),
    },
    experiencedFeelings: normalizeChartItems(input.experiencedFeelings),
    desiredFeelings: normalizeChartItems(input.desiredFeelings),
    expectationBalance: normalizeExpectationBalance(input.expectationBalance),
    recognitionQuestions: recognitionQuestions.length
      ? recognitionQuestions
      : periodRecognitionQuestions,
    freeTextQuestions: freeTextQuestions.length
      ? freeTextQuestions
      : periodFreeTextQuestions,
    participation,
    weeklySeries: weeklySeries.length
      ? weeklySeries
      : participation.weeklySeries,
    table: {
      rows: asArray(asObject(input.table).rows, normalizeTableRow),
    },
  };
}

export function normalizeWeeklyDashboardResponse(
  value: unknown,
  {
    fallbackWeekFilter,
    selectedSegment,
  }: {
    fallbackWeekFilter?: IsYatirimWeekFilter;
    selectedSegment?: string;
  } = {},
): WeeklyDashboardResponse {
  const input = asObject(value);
  const meta = asObject(input.meta);
  const selectedSegmentInput = asObject(input.selectedSegment);
  const resolvedWeekFilter = normalizeWeekFilterLike(
    meta.weekFilter,
    fallbackWeekFilter || { mode: DEFAULT_IS_YATIRIM_WEEK_MODE },
  );
  const rawQuestionModel = asString(meta.questionModel);
  const questionModel = ["legacy", "likert", "free_text", "mixed"].includes(
    rawQuestionModel,
  )
    ? (rawQuestionModel as IsYatirimWeeklyQuestionModel)
    : undefined;
  const segment = normalizeWeeklyDashboardSegmentData(selectedSegmentInput);
  const unvan = input.selectedUnvan
    ? normalizeWeeklyDashboardSegmentData(input.selectedUnvan)
    : null;
  const inferFeedForward =
    questionModel !== "mixed" &&
    isFeedForwardQuestionSet((unvan || segment).recognitionQuestions);

  return {
    meta: {
      periodLabel: asString(meta.periodLabel, "Bu Hafta"),
      weekFilter: resolvedWeekFilter,
      previousWeekFilter: meta.previousWeekFilter
        ? normalizeWeekFilterLike(meta.previousWeekFilter, resolvedWeekFilter)
        : undefined,
      segments: asArray(meta.segments, normalizeSegmentOption),
      unvans: asArray(meta.unvans, normalizeSegmentOption),
      categories: Array.isArray(meta.categories)
        ? asArray(meta.categories, normalizeCategory)
        : [
            ...asArray(
              asObject(meta.categories).experienced,
              normalizeCategory,
            ),
            ...asArray(asObject(meta.categories).desired, normalizeCategory),
          ],
      selectedSegmentId: asString(
        meta.selectedSegmentId || selectedSegmentInput.segmentId,
        selectedSegment || DEFAULT_IS_YATIRIM_WEEKLY_SEGMENT,
      ),
      selectedUnvanId: asString(meta.selectedUnvanId) || null,
      generatedAt: asString(meta.generatedAt),
      ...(questionModel ? { questionModel } : {}),
      ...(meta.questionSet === "feed_forward" || inferFeedForward
        ? { questionSet: "feed_forward" as const }
        : {}),
    },
    selectedSegment: segment,
    selectedUnvan: unvan,
  };
}

export function formatWeeklyPercent(value: number | null, fractionDigits = 1) {
  if (value === null) {
    return "-";
  }

  return `${new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
  }).format(value)}%`;
}

export function formatWeeklyPp(value: number | null, fractionDigits = 1) {
  if (value === null) {
    return "-";
  }

  const formatted = new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
    signDisplay: "always",
  }).format(value);

  return `${formatted}pp`;
}

export function formatWeeklyCount(value: number) {
  return new Intl.NumberFormat("tr-TR").format(value);
}
