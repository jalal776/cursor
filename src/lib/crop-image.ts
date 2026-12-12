export type CropPixels = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type CropSource = HTMLImageElement | ImageBitmap;

/** Width and height of a loaded image or bitmap. */
function sourceSize(image: CropSource): { width: number; height: number } {
  if ("naturalWidth" in image) {
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  return { width: image.width, height: image.height };
}

/** True when any sampled pixel in the crop is transparent. */
function canvasHasAlpha(context: CanvasRenderingContext2D, width: number, height: number): boolean {
  const data = context.getImageData(0, 0, width, height).data;
  for (let index = 3; index < data.length; index += 16) {
    if (data[index] !== 255) {
      return true;
    }
  }
  return false;
}

/** Draw the confirmed crop once and return a PNG (when alpha remains) or JPEG blob. */
export async function getCroppedImage(image: CropSource, crop: CropPixels, source: "png" | "jpeg"): Promise<Blob> {
  const bounds = sourceSize(image);
  const x = Math.max(0, crop.x);
  const y = Math.max(0, crop.y);
  const width = Math.min(crop.width, bounds.width - x);
  const height = Math.min(crop.height, bounds.height - y);
  if (width < 1 || height < 1) {
    throw new Error("برش تصویر خارج از محدوده است. دوباره تنظیم کنید.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("برش تصویر ممکن نشد. تصویر دیگری انتخاب کنید.");
  }

  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
  const png = source === "png" && canvasHasAlpha(context, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, png ? "image/png" : "image/jpeg", png ? undefined : 0.92);
  });
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) {
    throw new Error("برش تصویر ممکن نشد. تصویر دیگری انتخاب کنید.");
  }
  return blob;
}
