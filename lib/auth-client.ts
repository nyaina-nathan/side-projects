import type { AuthMode } from "@/types/auth.types";

export type AuthPayload = {
  email: string;
  password: string;
  full_name?: string;
  username?: string;
};

export type AuthResult = { ok: true } | { ok: false; message: string };

export async function submitAuth(
  mode: AuthMode,
  payload: AuthPayload,
): Promise<AuthResult> {
  const response = await fetch(`/api/auth/${mode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  if (response.ok) {
    return { ok: true };
  }

  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return {
    ok: false,
    message: data?.error?.message ?? "Something went wrong. Please try again.",
  };
}
