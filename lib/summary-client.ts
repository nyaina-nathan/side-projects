import type { PrepareSummaryResult, RegenerateResult, Summary } from "@/types/summary.types";

export type RequestSummaryResult =
  | { ok: true; regenerated: boolean; summary: Summary }
  | { ok: false; status: number; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

async function postJson(path: string, body?: unknown): Promise<Response> {
  return fetch(path, {
    method: "POST",
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export async function requestSummary(
  projectId: string,
): Promise<RequestSummaryResult> {
  try {
    const prepareResponse = await postJson(
      `/api/projects/${projectId}/summaries/prepare`,
    );

    if (!prepareResponse.ok) {
      return {
        ok: false,
        status: prepareResponse.status,
        message: await readErrorMessage(prepareResponse),
      };
    }

    const prepared = (await prepareResponse.json()) as PrepareSummaryResult;

    if (!prepared.changed) {
      return {
        ok: true,
        regenerated: false,
        summary: prepared.summary,
      };
    }

    const generateResponse = await postJson(
      `/api/projects/${projectId}/summaries/generate`,
      prepared.context,
    );

    if (!generateResponse.ok) {
      return {
        ok: false,
        status: generateResponse.status,
        message: await readErrorMessage(generateResponse),
      };
    }

    const data = (await generateResponse.json()) as RegenerateResult;

    return {
      ok: true,
      regenerated: data.regenerated,
      summary: data.summary,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}
