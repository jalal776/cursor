import { detectImageKind, type ImageKind } from "@/lib/image-kind";
import { fittedPreviewSize, IMAGE_MAX_BYTES, IMAGE_MAX_EDGE, IMAGE_MAX_PIXELS, IMAGE_MIN_EDGE } from "@/lib/image-limits";

export type ImagePreview = {
  url: string;
  width: number;
  height: number;
  source: "png" | "jpeg";
};

/** Draw once into a capped canvas and drop the full-size bitmap before encoding. */
async function rasterToBlob(bitmap: ImageBitmap, width: number, height: number, source: "png" | "jpeg"): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("این تصویر باز نشد. یک فایل JPG، PNG یا HEIC سالم انتخاب کنید.");
  }
  context.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height, 0, 0, width, height);
  bitmap.close();
  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, source === "png" ? "image/png" : "image/jpeg", source === "png" ? undefined : 0.92);
    });
    if (!blob) {
      throw new Error("این تصویر باز نشد. یک فایل JPG، PNG یا HEIC سالم انتخاب کنید.");
    }
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Decode HEIC in the browser, or through a temporary JPEG when the browser cannot. */
async function decodeHeif(file: File): Promise<{ bitmap: ImageBitmap; source: "png" | "jpeg" }> {
  try {
    return { bitmap: await createImageBitmap(file, { imageOrientation: "from-image" }), source: "png" };
  } catch {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    if (!blob) {
      throw new Error("این تصویر HEIC باز نشد. فایل دیگری انتخاب کنید.");
    }
    return { bitmap: await createImageBitmap(blob, { imageOrientation: "from-image" }), source: "jpeg" };
  }
}

/** Decode the file once, then keep only a single preview bitmap for the cropper. */
async function decodePreview(file: File, kind: ImageKind): Promise<{ bitmap: ImageBitmap; source: "png" | "jpeg" }> {
  if (kind === "heif") {
    return decodeHeif(file);
  }
  return {
    bitmap: await createImageBitmap(file, { imageOrientation: "from-image" }),
    source: kind === "png" ? "png" : "jpeg",
  };
}

/** Validate size and pixels, then return one object URL capped for the cropper. */
export async function prepareImagePreview(file: File): Promise<ImagePreview> {
  if (file.size > IMAGE_MAX_BYTES) {
    throw new Error("حجم تصویر باید حداکثر ۵ مگابایت باشد.");
  }

  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const kind = detectImageKind(header);
  if (!kind) {
    throw new Error("فقط JPG، PNG، HEIC و HEIF پذیرفته می‌شود.");
  }

  const decoded = await decodePreview(file, kind);
  let released = false;
  const release = () => {
    if (!released) {
      decoded.bitmap.close();
      released = true;
    }
  };

  try {
    const width = decoded.bitmap.width;
    const height = decoded.bitmap.height;
    if (width < IMAGE_MIN_EDGE || height < IMAGE_MIN_EDGE) {
      throw new Error("هر ضلع تصویر باید حداقل ۳۰۰ پیکسل باشد.");
    }
    if (width > IMAGE_MAX_EDGE || height > IMAGE_MAX_EDGE || width * height > IMAGE_MAX_PIXELS) {
      throw new Error("ابعاد تصویر بیش از حد بزرگ است.");
    }

    const fitted = fittedPreviewSize(width, height);
    const blob = await rasterToBlob(decoded.bitmap, fitted.width, fitted.height, decoded.source);
    released = true;
    return { url: URL.createObjectURL(blob), width: fitted.width, height: fitted.height, source: decoded.source };
  } catch (error) {
    release();
    throw error;
  }
}
