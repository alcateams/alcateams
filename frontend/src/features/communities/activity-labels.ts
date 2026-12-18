import { type ActivityGranularity, type ActivityPeriod } from '@/types/api'

export const ACTIVITY_PERIOD_LABELS: Record<ActivityPeriod, string> = {
  '30d': '30 jours',
  '3m': '3 mois',
  '12m': '12 mois',
}

/**
 * The server's `YYYY-MM-DD` or `YYYY-MM` key as a UTC date: formatting it in UTC too keeps the
 * day from shifting with the viewer's time zone.
 */
function toUtcDate(date: string) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

const TICK_FORMAT: Record<ActivityGranularity, Intl.DateTimeFormat> = {
  day: new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }),
  month: new Intl.DateTimeFormat('fr-FR', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }),
}

const FULL_FORMAT: Record<ActivityGranularity, Intl.DateTimeFormat> = {
  day: new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }),
  month: new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }),
}

/** Short label under a bar: "19 nov." for a day, "nov. 26" for a month. */
export function formatActivityTick(
  date: string,
  granularity: ActivityGranularity
) {
  return TICK_FORMAT[granularity].format(toUtcDate(date))
}

/** Full label in the tooltip: "jeudi 19 novembre" for a day, "novembre 2026" for a month. */
export function formatActivityDate(
  date: string,
  granularity: ActivityGranularity
) {
  return FULL_FORMAT[granularity].format(toUtcDate(date))
}
