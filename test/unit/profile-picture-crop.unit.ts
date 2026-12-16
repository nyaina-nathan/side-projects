import { describe, expect, it, vi } from "vitest";
import {
  drawProfilePictureCrop,
  getProfilePictureOutputSize,
  normalizeCropArea,
} from "@/lib/profile-picture-crop";

describe("profile picture crop", () => {
  it("rounds and clamps a crop area to the image bounds", () => {
    expect(
      normalizeCropArea(
        { x: 420.4, y: 310.6, width: 200.2, height: 120.4 },
        500,
        400,
      ),
    ).toEqual({ x: 300, y: 280, width: 200, height: 120 });
  });

  it("rejects invalid crop areas and image dimensions", () => {
    expect(() =>
      normalizeCropArea({ x: 0, y: 0, width: 0, height: 10 }, 100, 100),
    ).toThrow("Invalid crop area");
    expect(() =>
      normalizeCropArea({ x: 0, y: 0, width: 10, height: 10 }, 0, 100),
    ).toThrow("Invalid crop area");
  });

  it("caps the output at 512 pixels and never upscales", () => {
    expect(
      getProfilePictureOutputSize({ x: 0, y: 0, width: 1024, height: 1024 }),
    ).toBe(512);
    expect(
      getProfilePictureOutputSize({ x: 0, y: 0, width: 200, height: 180 }),
    ).toBe(180);
    expect(
      getProfilePictureOutputSize({ x: 0, y: 0, width: 1023.8, height: 1023.8 }),
    ).toBe(512);
  });

  it("rejects non-positive output sizes", () => {
    expect(() =>
      getProfilePictureOutputSize({ x: 0, y: 0, width: 0, height: 10 }),
    ).toThrow("Invalid crop area");
  });

  it("draws the clamped crop onto a white square canvas", () => {
    const context = {
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      fillStyle: "",
      imageSmoothingEnabled: false,
      imageSmoothingQuality: "low",
    } as unknown as CanvasRenderingContext2D;
    const image = {} as CanvasImageSource;

    const size = drawProfilePictureCrop(
      context,
      image,
      { x: 900, y: 700, width: 400, height: 300 },
      1000,
      800,
    );

    expect(size).toBe(300);
    expect(context.fillStyle).toBe("#ffffff");
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 300, 300);
    expect(context.imageSmoothingEnabled).toBe(true);
    expect(context.imageSmoothingQuality).toBe("high");
    expect(context.drawImage).toHaveBeenCalledWith(
      image,
      600,
      500,
      400,
      300,
      0,
      0,
      300,
      300,
    );
  });
});
