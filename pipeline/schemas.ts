/**
 * Zod schemas for rows of the real NHS England source files. Each schema
 * validates and normalises one row; output shapes live in lib/data/schemas.ts.
 */
import { z } from "zod";
import {
  DataError,
  normaliseLabel,
  normaliseOdsCode,
  optional,
  parseCount,
  toHcpType,
  toInterval,
  toMode,
  toStatus,
} from "./normalise";

/** Wraps a normalising function that throws, so its message becomes a Zod issue. */
function via<T>(fn: (raw: string) => T) {
  return z.string().transform((raw, ctx) => {
    try {
      return fn(raw);
    } catch (error) {
      ctx.addIssue({ code: "custom", message: (error as Error).message });
      return z.NEVER;
    }
  });
}

const text = z.string().transform(normaliseLabel);
const optionalText = z
  .string()
  .optional()
  .transform((raw) => optional(raw));

export const AppointmentRow = z.object({
  APPOINTMENT_MONTH_START_DATE: text,
  GP_CODE: via(normaliseOdsCode),
  GP_NAME: text,
  PCN_CODE: optionalText,
  PCN_NAME: optionalText,
  SUB_ICB_LOCATION_CODE: text.pipe(z.string().min(1)),
  HCP_TYPE: via(toHcpType),
  APPT_MODE: via(toMode),
  TIME_BETWEEN_BOOK_AND_APPT: via(toInterval),
  COUNT_OF_APPOINTMENTS: via((raw) => parseCount(raw, "appointment count")),
  APPT_STATUS: via(toStatus),
});
export type AppointmentRow = z.infer<typeof AppointmentRow>;

export const PatientTotalRow = z.object({
  EXTRACT_DATE: text,
  TYPE: z.literal("GP"),
  SEX: z.literal("ALL"),
  AGE: z.literal("ALL"),
  SUB_ICB_LOCATION_CODE: text.pipe(z.string().min(1)),
  CODE: via(normaliseOdsCode),
  POSTCODE: optionalText,
  NUMBER_OF_PATIENTS: via((raw) => parseCount(raw, "patient count")),
});
export type PatientTotalRow = z.infer<typeof PatientTotalRow>;

export const PatientMappingRow = z.object({
  PRACTICE_CODE: via(normaliseOdsCode),
  PRACTICE_NAME: text,
  PRACTICE_POSTCODE: optionalText,
  PCN_CODE: optionalText,
  PCN_NAME: optionalText,
  SUB_ICB_LOCATION_CODE: text,
});
export type PatientMappingRow = z.infer<typeof PatientMappingRow>;

export const NationalOverviewRow = z.object({
  APPOINTMENT_MONTH: text,
  APPOINTMENTS: via((raw) => parseCount(raw, "national appointment count")),
});

/** Validates one row, turning Zod's issues into a readable error with the row's location. */
export function validateRow<T extends z.ZodType>(
  schema: T,
  row: unknown,
  where: string,
): z.output<T> {
  const result = schema.safeParse(row);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`)
      .join("; ");
    throw new DataError(`${where}: ${issues}`);
  }
  return result.data;
}
