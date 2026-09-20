import { AppError } from "@/lib/errors";

const REQUEST_TIMEOUT_MS = 55_000;

type CloudinaryUploadResponse = {
  secure_url?: string;
};

function uploadError(message: string): AppError {
  return new AppError("Internal Server Error", 500, message, "upload");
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
