import { z } from "zod";
import type { GithubCallbackQuery } from "@/types/github.types";
import { validate } from "@/validators/validation";

const CALLBACK_FIELDS = ["installation_id", "state"] as const;

const callbackQuerySchema = z.object({
  installation_id: z.coerce.number().int().positive(),
  state: z.string().min(1),
});

export function validateGithubCallbackQuery(
  searchParams: URLSearchParams,
): GithubCallbackQuery {
  return validate(
    callbackQuerySchema,
    Object.fromEntries(searchParams),
    CALLBACK_FIELDS,
  );
}
