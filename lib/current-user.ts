import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { verifyAccessToken } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { getUserProfile } from "@/services/auth.services";
import type { UserProfile } from "@/types/auth.types";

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

export async function requireCurrentUserProfile(): Promise<UserProfile> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  const payload = token ? await verifyAccessToken(token) : null;

  if (!payload) {
    redirect("/login");
  }

  try {
    return await getUserProfile(payload.sub);
  } catch {
    redirect("/login");
  }
}
