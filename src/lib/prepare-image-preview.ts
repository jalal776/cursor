import { detectImageKind, type ImageKind } from "@/lib/image-kind";
import { IMAGE_MAX_BYTES, IMAGE_MAX_EDGE, IMAGE_MAX_PIXELS, IMAGE_MIN_EDGE } from "@/lib/image-limits";

export type ImagePreview = {
  url: string;
  width: number;
  height: number;
  source: "png" | "jpeg";
};

/** Load an object URL and report its decoded size. */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("این تصویر باز نشد. یک فایل JPG، PNG یا HEIC سالم انتخاب کنید."));
    image.src = url;
  });
}

/** Paint a bitmap into a temporary PNG blob for the cropper. */
async function bitmapToPng(bitmap: ImageBitmap): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("این تصویر HEIC باز نشد. فایل دیگری انتخاب کنید.");
  }
  context.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (!blob) {
    throw new Error("این تصویر HEIC باز نشد. فایل دیگری انتخاب کنید.");
  }
  return blob;
}

/** Make a browser-decodable preview. The blob is temporary and is not uploaded as-is. */
async function heifPreview(file: File): Promise<{ blob: Blob; source: "png" | "jpeg" }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      return { blob: await bitmapToPng(bitmap), source: "png" };
    } finally {
      bitmap.close();
    }
  } catch {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    if (!blob) {
      throw new Error("این تصویر HEIC باز نشد. فایل دیگری انتخاب کنید.");
    }
    return { blob, source: "jpeg" };
  }
}

/** Validate size and pixels, then return an object URL the cropper can show. */
export async function prepareImagePreview(file: File): Promise<ImagePreview> {
  if (file.size > IMAGE_MAX_BYTES) {
    throw new Error("حجم تصویر باید حداکثر ۵ مگابایت باشد.");
  }

  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const kind: ImageKind | null = detectImageKind(header);
  if (!kind) {
    throw new Error("فقط JPG، PNG، HEIC و HEIF پذیرفته می‌شود.");
  }

  const still: "png" | "jpeg" = kind === "png" ? "png" : "jpeg";
  const preview = kind === "heif" ? await heifPreview(file) : { blob: file, source: still };
  const url = URL.createObjectURL(preview.blob);
  try {
    const image = await loadImage(url);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (width < IMAGE_MIN_EDGE || height < IMAGE_MIN_EDGE) {
      throw new Error("هر ضلع تصویر باید حداقل ۳۰۰ پیکسل باشد.");
    }
    if (width > IMAGE_MAX_EDGE || height > IMAGE_MAX_EDGE || width * height > IMAGE_MAX_PIXELS) {
      throw new Error("ابعاد تصویر بیش از حد بزرگ است.");
    }
    return { url, width, height, source: preview.source };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
