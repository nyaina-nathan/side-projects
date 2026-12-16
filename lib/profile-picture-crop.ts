export type CropArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const PROFILE_PICTURE_MAX_SIZE = 512;
const PROFILE_PICTURE_QUALITY = 0.9;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function normalizeCropArea(
  crop: CropArea,
  imageWidth: number,
  imageHeight: number,
): CropArea {
  if (
    !Number.isFinite(imageWidth) ||
    !Number.isFinite(imageHeight) ||
    imageWidth < 1 ||
    imageHeight < 1 ||
    !Number.isFinite(crop.x) ||
    !Number.isFinite(crop.y) ||
    !Number.isFinite(crop.width) ||
    !Number.isFinite(crop.height) ||
    crop.width <= 0 ||
    crop.height <= 0
  ) {
    throw new Error("Invalid crop area");
  }

  const width = clamp(Math.round(crop.width), 1, Math.floor(imageWidth));
  const height = clamp(Math.round(crop.height), 1, Math.floor(imageHeight));
  const x = clamp(
    Math.round(crop.x),
    0,
    Math.max(0, Math.floor(imageWidth) - width),
  );
  const y = clamp(
    Math.round(crop.y),
    0,
    Math.max(0, Math.floor(imageHeight) - height),
  );

  return { x, y, width, height };
}

export function getProfilePictureOutputSize(crop: CropArea): number {
  const side = Math.min(crop.width, crop.height);

  if (!Number.isFinite(side) || side <= 0) {
    throw new Error("Invalid crop area");
  }

  return clamp(Math.floor(side), 1, PROFILE_PICTURE_MAX_SIZE);
}

type CropContext = Pick<
  CanvasRenderingContext2D,
  | "drawImage"
  | "fillRect"
  | "fillStyle"
  | "imageSmoothingEnabled"
  | "imageSmoothingQuality"
>;

export function drawProfilePictureCrop(
  context: CropContext,
  image: CanvasImageSource,
  crop: CropArea,
  imageWidth: number,
  imageHeight: number,
): number {
  const normalized = normalizeCropArea(crop, imageWidth, imageHeight);
  const outputSize = getProfilePictureOutputSize(normalized);

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, outputSize, outputSize);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    normalized.x,
    normalized.y,
    normalized.width,
    normalized.height,
    0,
    0,
    outputSize,
    outputSize,
  );

  return outputSize;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not decode image"));
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not encode image"));
        }
      },
      "image/jpeg",
      PROFILE_PICTURE_QUALITY,
    );
  });
}

export async function createCroppedProfilePicture(
  source: Blob,
  crop: CropArea,
): Promise<File> {
  const url = URL.createObjectURL(source);

  try {
    const image = await loadImage(url);
    const width = image.naturalWidth;
    const height = image.naturalHeight;

    if (width < 1 || height < 1) {
      throw new Error("Image has no dimensions");
    }

    const normalized = normalizeCropArea(crop, width, height);
    const outputSize = getProfilePictureOutputSize(normalized);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas is unavailable");
    }

    canvas.width = outputSize;
    canvas.height = outputSize;
    drawProfilePictureCrop(context, image, normalized, width, height);

    const blob = await canvasToBlob(canvas);

    return new File([blob], "profile-picture.jpg", {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
