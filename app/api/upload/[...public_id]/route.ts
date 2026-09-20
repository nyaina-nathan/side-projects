import { type NextRequest, NextResponse } from "next/server";
import { deleteImage } from "@/lib/cloudinary";
import { getCurrentUserId } from "@/lib/current-user";
import { badRequest } from "@/lib/errors";
import { withErrorHandling } from "@/lib/handler";

type RouteParams = { params: Promise<{ public_id: string[] }> };

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    await getCurrentUserId(request);

    const publicId = (await params).public_id.join("/");

    if (publicId.length === 0) {
      throw badRequest("A public_id is required", "upload");
    }

    await deleteImage(publicId);

    return new NextResponse(null, { status: 204 });
  },
);
