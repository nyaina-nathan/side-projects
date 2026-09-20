import { getCurrentUserId } from "@/lib/current-user";
import { uploadImage } from "@/lib/cloudinary";
import { badRequest } from "@/lib/errors";
import { withErrorHandling } from "@/lib/handler";
import { NextRequest, NextResponse } from "next/server";

export const POST = withErrorHandling(async (request: NextRequest) => {
  await getCurrentUserId(request);

  const form = await request.formData().catch(() => undefined);
  const file = form?.get("file");

  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    throw badRequest("A valid image file is required", "upload");
  }

  const publicId = form?.get("public_id");
  const url = await uploadImage(
    file,
    typeof publicId === "string" && publicId.length > 0 ? publicId : undefined,
  );

  return NextResponse.json(url);
});