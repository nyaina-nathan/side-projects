import { AppError } from "@/lib/errors";
import type { SummaryMessage } from "@/types/summary.types";
import { OpenRouter } from "@openrouter/sdk";

const REQUEST_TIMEOUT_MS = 55_000;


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

  let response;

  try {

    const client = new OpenRouter({
      apiKey
    });

    response = await client.chat.send({
      chatRequest: {
        model: process.env.OPENROUTER_MODEL,
        messages
      },
    });

  } catch(e) {
    console.error(e)
    throw summaryError("Failed to reach the summary service");
  } finally {
    clearTimeout(timeout);
  }
  
  if (!("choices" in response)) {
    throw summaryError("Summary generation returned an empty response");
  }

  const content = response.choices?.[0]?.message?.content;

  if (!content) {
    throw summaryError("Summary generation returned an empty response");
  }

  if (typeof content === "string") {
    return content;
  }

  return content
    .map((item) => ("text" in item && typeof item.text === "string" ? item.text : ""))
    .join("");
}
