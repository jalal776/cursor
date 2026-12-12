import convert from "heic-convert";
import sharp, { type Metadata } from "sharp";

import { detectImageKind } from "../../lib/image-kind";
import {
  IMAGE_MAX_BYTES,
  IMAGE_MAX_EDGE,
  IMAGE_MAX_PIXELS,
  IMAGE_MIN_EDGE,
  IMAGE_OUTPUT_EDGE,
  IMAGE_WEBP_EFFORT,
  IMAGE_WEBP_QUALITY,
} from "../../lib/image-limits";
import { ImageProcessError } from "./errors";

type OrientedSize = { width: number; height: number };

/** Swap axes when EXIF orientation is a 90-degree turn. */
function orientedSize(width: number, height: number, orientation: number): OrientedSize {
  if (orientation >= 5 && orientation <= 8) {
    return { width: height, height: width };
  }
  return { width, height };
}

/** True when sharp refused the bitmap because it has too many pixels. */
function isPixelLimit(error: unknown): boolean {
  return error instanceof Error && /pixel limit|exceeds pixel/i.test(error.message);
}

/** Decode HEIC/HEIF in memory. The temporary PNG is not written to disk. */
async function decodeHeif(bytes: Uint8Array): Promise<Buffer> {
  try {
    const decoded = await convert({ buffer: bytes, format: "PNG" });
    return Buffer.from(decoded);
  } catch {
    throw new ImageProcessError("corrupt", "فایل تصویر خراب است یا قابل خواندن نیست.", 422);
  }
}

/** Rotate, require a square bitmap, and encode a 500×500 WebP. */
async function toWebp(encoded: Buffer): Promise<Buffer> {
  const options = { limitInputPixels: IMAGE_MAX_PIXELS, failOn: "error" as const, animated: false };
  let meta: Metadata;
  try {
    meta = await sharp(encoded, options).metadata();
  } catch (error) {
    if (isPixelLimit(error)) {
      throw new ImageProcessError("too-many-pixels", "تعداد پیکسل‌های تصویر بیش از حد مجاز است.", 422);
    }
    throw new ImageProcessError("corrupt", "فایل تصویر خراب است یا قابل خواندن نیست.", 422);
  }

  if ((meta.pages ?? 1) > 1) {
    throw new ImageProcessError("unsupported", "فقط یک تصویر ثابت پذیرفته می‌شود.", 415);
  }

  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const size = orientedSize(width, height, meta.orientation ?? 1);
  if (size.width < 1 || size.height < 1) {
    throw new ImageProcessError("corrupt", "فایل تصویر خراب است یا قابل خواندن نیست.", 422);
  }
  if (size.width * size.height > IMAGE_MAX_PIXELS) {
    throw new ImageProcessError("too-many-pixels", "تعداد پیکسل‌های تصویر بیش از حد مجاز است.", 422);
  }
  if (size.width > IMAGE_MAX_EDGE || size.height > IMAGE_MAX_EDGE) {
    throw new ImageProcessError("too-large-dimensions", "ابعاد تصویر بیش از حد بزرگ است.", 422);
  }
  if (size.width < IMAGE_MIN_EDGE || size.height < IMAGE_MIN_EDGE) {
    throw new ImageProcessError("too-small", "هر ضلع تصویر باید حداقل ۳۰۰ پیکسل باشد.", 422);
  }
  if (Math.abs(size.width - size.height) > 1) {
    throw new ImageProcessError("not-square", "تصویر باید مربعی باشد.", 422);
  }

  const webp = await sharp(encoded, options)
    .rotate()
    .resize(IMAGE_OUTPUT_EDGE, IMAGE_OUTPUT_EDGE, { fit: "cover", position: "centre" })
    .webp({ quality: IMAGE_WEBP_QUALITY, effort: IMAGE_WEBP_EFFORT, alphaQuality: IMAGE_WEBP_QUALITY })
    .toBuffer();

  const output = await sharp(webp).metadata();
  if (output.format !== "webp" || output.width !== IMAGE_OUTPUT_EDGE || output.height !== IMAGE_OUTPUT_EDGE) {
    throw new ImageProcessError("corrupt", "تبدیل تصویر انجام نشد.", 500);
  }
  return webp;
}

/** Validate bytes and convert them to the stored WebP. Never trusts the file name. */
export async function processImage(bytes: Uint8Array): Promise<Buffer> {
  if (bytes.byteLength > IMAGE_MAX_BYTES) {
    throw new ImageProcessError("too-large", "حجم تصویر باید حداکثر ۵ مگابایت باشد.", 413);
  }
  const kind = detectImageKind(bytes);
  if (!kind) {
    throw new ImageProcessError("unsupported", "فقط JPG، PNG، HEIC و HEIF پذیرفته می‌شود.", 415);
  }
  const encoded = kind === "heif" ? await decodeHeif(bytes) : Buffer.from(bytes);
  return toWebp(encoded);
}
