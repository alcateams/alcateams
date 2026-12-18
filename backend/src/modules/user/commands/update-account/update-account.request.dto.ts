import { z } from "zod";
import { latestAllowedBirthDate, MIN_USER_AGE } from "../../domain/user.age";
import { SUPPORTED_LANGUAGES } from "../../domain/user.languages";

const MIN_BIRTH_DATE = "1900-01-01";

export const updateAccountDto = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Le nom doit contenir au moins 2 caractères")
      .max(30, "Le nom ne peut pas dépasser 30 caractères"),

    // A calendar date without time zone (`YYYY-MM-DD`), so the day never shifts between time zones.
    birthDate: z.iso
      .date("Date de naissance invalide")
      .refine((value) => value >= MIN_BIRTH_DATE, "Date de naissance invalide")
      .refine(
        (value) => value <= latestAllowedBirthDate(),
        `Vous devez avoir au moins ${MIN_USER_AGE} ans`,
      ),

    language: z.enum(SUPPORTED_LANGUAGES, "Langue non prise en charge"),
  })
  .strict();

export type UpdateAccountRequest = z.infer<typeof updateAccountDto>;
