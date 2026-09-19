import { AppError } from "@/lib/errors";
import type { SummaryMessage } from "@/types/summary.types";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "anthropic/claude-haiku-4.5";
const REQUEST_TIMEOUT_MS = 55_000;

type ChatCompletionResponse = {
  choices?: { message?: { content?: string | null } }[];
};

function summaryError(message: string): AppError {
  return new AppError("Internal Server Error", 500, message, "summaries");
}

export async function generateSummary(
  messages: SummaryMessage[],
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw summaryError("Summary generation is not configured");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;

  try {
    response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.APP_BASE_URL || "http://localhost:3000",
        "X-OpenRouter-Title": "Side Projects",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
        messages,
        temperature: 0.4,
        max_completion_tokens: 1200,
      }),
      signal: controller.signal,
    });
  } catch {
    throw summaryError("Failed to reach the summary service");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw summaryError("Summary generation failed");
  }

  const data = (await response.json().catch(() => undefined)) as
    | ChatCompletionResponse
    | undefined;
  const content = data?.choices?.[0]?.message?.content?.trim();

  if (!content) {
    throw summaryError("Summary generation returned an empty response");
  }

  return content;
}
