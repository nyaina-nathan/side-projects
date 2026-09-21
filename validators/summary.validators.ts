import { z } from "zod";
import type {
  ListSummariesInput,
  SummaryPromptContext,
} from "@/types/summary.types";
import { validate } from "@/validators/validation";

const SUMMARY_PROMPT_CONTEXT_FIELDS = [
  "project",
  "repo",
  "commits",
  "diffs",
  "readme",
  "manifest",
  "note",
] as const;

const listSummariesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(10).default(10),
  offset: z.coerce.number().int().min(0).catch(0).default(0),
});

const summaryPromptContextSchema = z.object({
  project: z.object({
    title: z.string(),
    description: z.string().nullable(),
  }),
  repo: z.object({
    owner: z.string(),
    name: z.string(),
    branch: z.string(),
  }),
  commits: z.array(
    z.object({
      sha: z.string(),
      message: z.string(),
      author_name: z.string().nullable(),
      author_username: z.string().nullable(),
      authored_at: z.string(),
    }),
  ),
  diffs: z.string(),
  readme: z.string().nullable(),
  manifest: z.string().nullable(),
  note: z.string().nullable(),
});

export function validateListSummaries(
  searchParams: URLSearchParams,
): ListSummariesInput {
  return listSummariesSchema.parse(Object.fromEntries(searchParams));
}

export function validateSummaryPromptContext(
  body: unknown,
): SummaryPromptContext {
  return validate(
    summaryPromptContextSchema,
    body,
    SUMMARY_PROMPT_CONTEXT_FIELDS,
    "summaries",
  );
}
