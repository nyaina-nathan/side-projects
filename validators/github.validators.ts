import { z } from "zod";
import type {
  GithubCallbackQuery,
  ListCommitsInput,
} from "@/types/github.types";
import { validate } from "@/validators/validation";

const CALLBACK_FIELDS = ["installation_id", "state"] as const;

const callbackQuerySchema = z.object({
  installation_id: z.coerce.number().int().positive(),
  state: z.string().min(1),
});

const listCommitsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(20).default(20),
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

export function validateListCommits(
  searchParams: URLSearchParams,
): ListCommitsInput {
  return listCommitsSchema.parse(Object.fromEntries(searchParams));
}
