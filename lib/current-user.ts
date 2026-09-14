import type { NextRequest } from "next/server";
import { verifyAccessToken } from "@/lib/auth";
import { AppError } from "@/lib/errors";

export async function getCurrentUserId(request: NextRequest): Promise<string> {
  const token = request.cookies.get("access_token")?.value;
  const payload = token ? await verifyAccessToken(token) : null;

  if (!payload) {
    throw new AppError(
      "Unauthorized",
      401,
      "Missing or invalid access token",
      "auth",
    );
  }

  return payload.sub;
}
