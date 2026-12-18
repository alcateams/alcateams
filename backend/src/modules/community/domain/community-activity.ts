/** Periods offered by the "statistiques avancées" histogram (US-028). */
export const ACTIVITY_PERIODS = ["30d", "3m", "12m"] as const;
export type ActivityPeriod = (typeof ACTIVITY_PERIODS)[number];

/** Width of one histogram bar. */
export type ActivityGranularity = "day" | "month";

/**
 * Days and months are counted on the calendar of the platform's users, not UTC: a message posted
 * at 00:30 in Paris belongs to that day, not to the previous one.
 */
export const ACTIVITY_TIME_ZONE = "Europe/Paris";

/** One histogram bar: `date` is `YYYY-MM-DD` for a day, `YYYY-MM` for a month. */
export interface ActivityPoint {
  date: string;
  count: number;
}

/** A community's message count over a period, one point per day or month, oldest first. */
export interface CommunityActivityHistory {
  period: ActivityPeriod;
  granularity: ActivityGranularity;
  points: ActivityPoint[];
  /** Sum of the points' counts. */
  total: number;
}

const PERIOD_LAYOUT: Record<ActivityPeriod, { granularity: ActivityGranularity; size: number }> = {
  "30d": { granularity: "day", size: 30 },
  "3m": { granularity: "month", size: 3 },
  "12m": { granularity: "month", size: 12 },
};

export function granularityOf(period: ActivityPeriod): ActivityGranularity {
  return PERIOD_LAYOUT[period].granularity;
}

/** Today's year, month (1-12) and day on the calendar of `timeZone`. */
function calendarDate(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}

/**
 * Keys of the period's bars, oldest first, the last one being today (or this month) in
 * `timeZone`. "30d" covers today and the 29 days before it; "3m" and "12m" cover the current
 * month and the 2 or 11 months before it.
 */
export function activityBuckets(
  period: ActivityPeriod,
  now: Date,
  timeZone: string = ACTIVITY_TIME_ZONE,
): string[] {
  const { granularity, size } = PERIOD_LAYOUT[period];
  const { year, month, day } = calendarDate(now, timeZone);
  // Calendar arithmetic only: `Date.UTC` normalizes day 0 or month -1 into the previous
  // month or year, and the UTC time zone keeps the computed date from shifting.
  return Array.from({ length: size }, (_, index) => {
    const offset = size - 1 - index;
    return granularity === "day"
      ? new Date(Date.UTC(year, month - 1, day - offset)).toISOString().slice(0, 10)
      : new Date(Date.UTC(year, month - 1 - offset, 1)).toISOString().slice(0, 7);
  });
}

/** First calendar day (`YYYY-MM-DD`) covered by the bars. */
export function firstDayOf(buckets: string[], granularity: ActivityGranularity): string {
  const first = buckets[0] ?? "";
  return granularity === "day" ? first : `${first}-01`;
}
