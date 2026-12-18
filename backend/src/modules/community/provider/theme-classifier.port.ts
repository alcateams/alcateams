/** Picks the closest theme from `THEMES` (domain/themes.ts) for a free text. */
export interface ThemeClassifierPort {
  /** The theme id, or `null` on a weak match. Never throws: classification must not block a creation. */
  classify(text: string): Promise<string | null>;
}
