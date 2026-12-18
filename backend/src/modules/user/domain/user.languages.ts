/** Languages a user can pick for the platform. The frontend offers the same codes. */
export const SUPPORTED_LANGUAGES = ["en", "fr", "de", "es", "pt", "ru", "ja", "ko", "zh"] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
