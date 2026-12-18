/** Minimum age, in years, to set a date of birth on an account. */
export const MIN_USER_AGE = 14;

/**
 * Latest date of birth (`YYYY-MM-DD`, UTC) allowed for someone who must be at least `MIN_USER_AGE`
 * years old on `today`. A person whose birthday is exactly that day is old enough.
 */
export function latestAllowedBirthDate(today: Date = new Date()): string {
  const limit = new Date(today);
  limit.setUTCFullYear(limit.getUTCFullYear() - MIN_USER_AGE);
  return limit.toISOString().slice(0, 10);
}
