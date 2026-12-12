import { normalizeIranMobile } from "../../lib/iran-mobile";
import { IMAGE_MAX_BYTES, IMAGE_MULTIPART_OVERHEAD, IMAGE_OUTPUT_EDGE } from "../../lib/image-limits";
import { deleteOwned, saveWebp } from "./image-store";
import { processImage } from "./process-image";
import { ImageProcessError } from "./errors";
import { hitRateLimit } from "./rate-limit";
import { phoneFromCookieHeader, sessionCookie } from "./session";

const PHONE_LIMIT = 8;
const IP_LIMIT = 20;
const WINDOW_MS = 15 * 60 * 1000;

/** JSON error body used by the upload and session routes. */
function jsonError(message: string, status: number): Response {
  return Response.json({ success: false, message }, { status });
}

/** First forwarded address, used only as a rate-limit key. */
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (!forwarded) {
    return "unknown";
  }
  return forwarded.split(",")[0]?.trim() || "unknown";
}

/** Issue a session cookie for a normalized Iranian mobile. */
export async function handleSession(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("شماره موبایل معتبر نیست.", 400);
  }
  const phoneValue = body && typeof body === "object" && "phone" in body ? (body as { phone: unknown }).phone : "";
  const phone = normalizeIranMobile(typeof phoneValue === "string" ? phoneValue : "");
  if (!phone) {
    return jsonError("شماره موبایل معتبر نیست.", 400);
  }
  try {
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": sessionCookie(phone),
      },
    });
  } catch {
    return jsonError("ذخیره تصویر پیکربندی نشده است.", 500);
  }
}

/** Validate, convert, and store one cropped image for the signed-in phone. */
export async function handleImageUpload(request: Request): Promise<Response> {
  if (hitRateLimit(`ip:${clientIp(request)}`, IP_LIMIT, WINDOW_MS)) {
    return jsonError("تعداد بارگذاری‌ها زیاد است. کمی بعد دوباره تلاش کنید.", 429);
  }

  const phone = phoneFromCookieHeader(request.headers.get("cookie"));
  if (!phone) {
    return jsonError("برای بارگذاری تصویر وارد شوید.", 401);
  }
  if (hitRateLimit(`phone:${phone}`, PHONE_LIMIT, WINDOW_MS)) {
    return jsonError("تعداد بارگذاری‌ها زیاد است. کمی بعد دوباره تلاش کنید.", 429);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > IMAGE_MAX_BYTES + IMAGE_MULTIPART_OVERHEAD) {
    return jsonError("حجم تصویر باید حداکثر ۵ مگابایت باشد.", 413);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("فایل تصویر دریافت نشد.", 400);
  }

  const file = form.get("image");
  if (!(file instanceof File)) {
    return jsonError("فایل تصویر را انتخاب کنید.", 400);
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return jsonError("حجم تصویر باید حداکثر ۵ مگابایت باشد.", 413);
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const webp = await processImage(bytes);
    const url = await saveWebp(webp, phone);
    return Response.json({
      success: true,
      message: "Image uploaded successfully",
      data: {
        url,
        format: "webp",
        width: IMAGE_OUTPUT_EDGE,
        height: IMAGE_OUTPUT_EDGE,
      },
    });
  } catch (error) {
    if (error instanceof ImageProcessError) {
      return jsonError(error.message, error.status);
    }
    return jsonError("ذخیره تصویر انجام نشد. دوباره تلاش کنید.", 500);
  }
}

/** Remove one WebP when the signed-in phone owns it. */
export async function handleImageDelete(request: Request): Promise<Response> {
  const phone = phoneFromCookieHeader(request.headers.get("cookie"));
  if (!phone) {
    return jsonError("برای حذف تصویر وارد شوید.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("آدرس تصویر معتبر نیست.", 400);
  }
  const url = body && typeof body === "object" && "url" in body ? (body as { url: unknown }).url : "";
  if (typeof url !== "string") {
    return jsonError("آدرس تصویر معتبر نیست.", 400);
  }

  const result = await deleteOwned(url, phone);
  if (result === "forbidden") {
    return jsonError("اجازه حذف این تصویر را ندارید.", 403);
  }
  if (result === "missing") {
    return jsonError("تصویر پیدا نشد.", 404);
  }
  return Response.json({ success: true, message: "Image deleted" });
}
