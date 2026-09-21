import type {
  PrepareSummaryResult,
  RegenerateResult,
  SummaryPromptContext,
} from "@/types/summary.types";

type PrepareSummaryResultWithStatus =
  | ({ ok: true } & PrepareSummaryResult)
  | { ok: false; status: number; message: string };

type GenerateSummaryResultWithStatus =
  | ({ ok: true } & RegenerateResult)
  | { ok: false; status: number; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

async function postJson(
  path: string,
  body?: unknown,
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; message: string }> {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers:
      body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message: await readErrorMessage(response),
    };
  }

  return { ok: true, data: await response.json() };
}

export async function prepareSummary(
  projectId: string,
): Promise<PrepareSummaryResultWithStatus> {
  const result = await postJson(
    `/api/projects/${projectId}/summaries/prepare`,
  );

  if (!result.ok) {
    return result;
  }

  return { ok: true, ...(result.data as PrepareSummaryResult) };
}

export async function generateSummary(
  projectId: string,
  context: SummaryPromptContext,
): Promise<GenerateSummaryResultWithStatus> {
  const result = await postJson(
    `/api/projects/${projectId}/summaries/generate`,
    context,
  );

  if (!result.ok) {
    return result;
  }

  return { ok: true, ...(result.data as RegenerateResult) };
}
