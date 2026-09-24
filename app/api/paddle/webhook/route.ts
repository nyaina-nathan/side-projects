import { type NextRequest, NextResponse } from "next/server";
import { badRequest } from "@/lib/errors";
import { withErrorHandling } from "@/lib/handler";
import { getPaddleInstance } from "@/lib/paddle";
import { processPaddleEvent } from "@/services/paddle.services";

export const runtime = "nodejs";

export const POST = withErrorHandling(async (request: NextRequest) => {
  const signature = request.headers.get("paddle-signature") ?? "";
  // Signature verification needs the raw body, so never parse it as JSON.
  const rawBody = await request.text();
  const secret = process.env.PADDLE_NOTIFICATION_WEBHOOK_SECRET ?? "";

  if (!signature || !rawBody) {
    throw badRequest("Missing signature or body", "paddle");
  }

  const paddle = getPaddleInstance();
  const event = await paddle.webhooks.unmarshal(rawBody, secret, signature);

  if (event) {
    await processPaddleEvent(event);
  }

  return NextResponse.json({ received: true });
});
