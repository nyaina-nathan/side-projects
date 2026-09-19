import { z } from "zod";
import type {
  ConnectGithubRepoInput,
  GithubCallbackQuery,
  ListCommitsInput,
} from "@/types/github.types";
import { validate } from "@/validators/validation";

const CALLBACK_FIELDS = ["installation_id", "state"] as const;
const CONNECT_REPO_FIELDS = ["repo_full_name"] as const;

const callbackQuerySchema = z.object({
  installation_id: z.coerce.number().int().positive(),
  state: z.string().min(1),
  setup_action: z.string().optional(),
});

const connectRepoSchema = z.strictObject({
  repo_full_name: z
    .string()
    .trim()
    .regex(/^[^/]+\/[^/]+$/, "Must be in owner/name format"),
});

const listCommitsSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});

export function validateGithubCallbackQuery(
  searchParams: URLSearchParams,
): GithubCallbackQuery {
  return validate(
    callbackQuerySchema,
    Object.fromEntries(searchParams),
    CALLBACK_FIELDS,
    "github",
  );
}

export function validateConnectGithubRepo(
  body: unknown,
): ConnectGithubRepoInput {
  return validate(connectRepoSchema, body, CONNECT_REPO_FIELDS, "github");
}

export function validateListCommits(
  searchParams: URLSearchParams,
): ListCommitsInput {
  return listCommitsSchema.parse(Object.fromEntries(searchParams));
}
