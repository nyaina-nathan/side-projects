import { z } from "zod";
import type { ListSummariesInput } from "@/types/summary.types";

const listSummariesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).catch(10).default(10),
  offset: z.coerce.number().int().min(0).catch(0).default(0),
});

export function validateListSummaries(
  searchParams: URLSearchParams,
): ListSummariesInput {
  return listSummariesSchema.parse(Object.fromEntries(searchParams));
}
