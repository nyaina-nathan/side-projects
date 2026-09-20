import { createHash } from "node:crypto";
import { AppError, notFound } from "@/lib/errors";

const REQUEST_TIMEOUT_MS = 55_000;

type CloudinaryUploadResponse = {
  secure_url?: string;
};

type CloudinaryDestroyResponse = {
  result?: string;
};

function uploadError(message: string): AppError {
  return new AppError("Internal Server Error", 500, message, "upload");
}

function sign(params: Record<string, string | number>, apiSecret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

export function extractPublicId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  if (parsed.hostname !== "res.cloudinary.com") {
    return null;
  }

  const match = parsed.pathname.match(/\/upload\/(?:v\d+\/)?(.+)$/);
  if (!match) {
    return null;
  }

  return decodeURIComponent(match[1]).replace(/\.[^./]+$/, "");
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw uploadError("Upload is not configured");
  }
  return value;
}

export async function uploadImage(
  file: Blob,
  publicId?: string,
): Promise<string> {
  const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
  const apiKey = requireEnv("CLOUDINARY_API_KEY");
  const apiSecret = requireEnv("CLOUDINARY_API_SECRET");

  const form = new FormData();
  form.append("file", file);
  if (publicId) {
    form.append("public_id", publicId);
  }
  form.append("folder", "side_projects")

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;

  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
        },
        body: form,
        signal: controller.signal,
      },
    );
  } catch {
    throw uploadError("Failed to reach the upload service");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw uploadError("Image upload failed");
  }

  const data = (await response.json().catch(() => undefined)) as
    | CloudinaryUploadResponse
    | undefined;

  if (!data?.secure_url) {
    throw uploadError("Image upload returned no URL");
  }

  return data.secure_url;
}

export async function deleteImage(publicId: string): Promise<void> {
  const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
  const apiKey = requireEnv("CLOUDINARY_API_KEY");
  const apiSecret = requireEnv("CLOUDINARY_API_SECRET");

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = sign({ public_id: publicId, timestamp }, apiSecret);

  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: apiKey,
    signature,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;

  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
        signal: controller.signal,
      },
    );
  } catch {
    throw uploadError("Failed to reach the upload service");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw uploadError("Image deletion failed");
  }

  const data = (await response.json().catch(() => undefined)) as
    | CloudinaryDestroyResponse
    | undefined;

  if (data?.result === "not found") {
    throw notFound("Image not found", "upload");
  }

  if (data?.result !== "ok") {
    throw uploadError("Image deletion failed");
  }
}
