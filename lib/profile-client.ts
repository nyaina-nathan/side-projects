import { extractPublicId } from "@/lib/cloudinary-url";
import type { UserProfile } from "@/types/auth.types";

export type UpdateProfileInput = {
  full_name?: string;
  bio?: string | null;
  profile_picture_url?: string | null;
};

export type UpdateProfileResult =
  | { ok: true; profile: UserProfile }
  | { ok: false; status: number; message: string };

export type UploadProfilePictureResult =
  | { ok: true; url: string }
  | { ok: false; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function updateProfile(
  input: UpdateProfileInput,
): Promise<UpdateProfileResult> {
  try {
    const response = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, profile: (await response.json()) as UserProfile };
  } catch {
    return { ok: false, status: 0, message: "Network error. Please try again." };
  }
}

export async function uploadProfilePicture(
  file: File,
): Promise<UploadProfilePictureResult> {
  try {
    const body = new FormData();
    body.append("file", file);

    const response = await fetch("/api/upload", {
      method: "POST",
      credentials: "include",
      body,
    });

    if (!response.ok) {
      return { ok: false, message: await readErrorMessage(response) };
    }

    return { ok: true, url: (await response.json()) as string };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}

export async function deleteUploadedPicture(url: string): Promise<void> {
  const publicId = extractPublicId(url);

  if (!publicId) {
    return;
  }

  const path = publicId
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  try {
    await fetch(`/api/upload/${path}`, {
      method: "DELETE",
      credentials: "include",
    });
  } catch {
    // Best-effort rollback: ignore failures.
  }
}
