import { z } from "zod";

export const getConnectionSuggestionsQuerySchema = z.object({
  limit: z
    .string({ message: "Limit must be a positive integer" })
    .transform((val) => {
      const trimmed = val.trim();
      if (!/^\d+$/.test(trimmed)) {
        return Number.NaN;
      }
      return Number(trimmed);
    })
    .pipe(
      z
        .number({ message: "Limit must be a positive integer" })
        .int({ message: "Limit must be a positive integer" })
        .positive({ message: "Limit must be a positive integer" })
        .refine((val) => Number.isSafeInteger(val), {
          message: "Limit must be a valid positive integer",
        }),
    )
    .optional(),
  excludeUserId: z
    .string({ message: "Invalid excludeUserId" })
    .uuid({ message: "Invalid excludeUserId" })
    .optional(),
});

export type GetConnectionSuggestionsQueryInput = z.infer<
  typeof getConnectionSuggestionsQuerySchema
>;
