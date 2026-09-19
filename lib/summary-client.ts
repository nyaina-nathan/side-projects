import type { RegenerateResult, Summary } from "@/types/summary.types";

export type RequestSummaryResult =
  | { ok: true; regenerated: boolean; summary: Summary }
  | { ok: false; status: number; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function requestSummary(
  projectId: string,
): Promise<RequestSummaryResult> {
  try {
    const response = await fetch(
      `/api/projects/${projectId}/summaries/regenerate`,
      {
        method: "POST",
        credentials: "include",
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    const data = (await response.json()) as RegenerateResult;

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
