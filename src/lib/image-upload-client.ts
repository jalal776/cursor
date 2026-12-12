import { storedImageName } from "@/lib/image-limits";

type UploadPayload = {
  success?: boolean;
  message?: string;
  data?: { url?: string };
};

/** POST the cropped blob and report upload progress from 0 to 1. */
export function uploadCroppedImage(blob: Blob, onProgress: (ratio: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/images/upload");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(event.loaded / event.total);
      }
    };
    xhr.onerror = () => reject(new Error("ارتباط برقرار نشد. دوباره تلاش کنید."));
    xhr.onload = () => {
      let payload: UploadPayload = {};
      try {
        payload = JSON.parse(xhr.responseText) as UploadPayload;
      } catch {
        reject(new Error("پاسخ سرور خوانده نشد. دوباره تلاش کنید."));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload.success && payload.data?.url) {
        resolve(payload.data.url);
        return;
      }
      reject(new Error(payload.message || "بارگذاری انجام نشد. دوباره تلاش کنید."));
    };

    const type = blob.type === "image/png" ? "image/png" : "image/jpeg";
    const body = new FormData();
    body.append("image", new File([blob], type === "image/png" ? "avatar.png" : "avatar.jpg", { type }));
    xhr.send(body);
  });
}

/** Ask the server to delete one owned WebP. A missing file is already gone. */
export async function deleteStoredImage(url: string): Promise<void> {
  if (!storedImageName(url)) {
    return;
  }
  const response = await fetch("/api/images/upload", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ url }),
  });
  if (response.status === 404) {
    return;
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(payload?.message || "حذف تصویر انجام نشد. دوباره تلاش کنید.");
  }
}

/** Mint the httpOnly session cookie for this phone. */
export async function ensureImageSession(phone: string): Promise<void> {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ phone }),
  });
  if (!response.ok) {
    throw new Error("نشست تصویر برقرار نشد. صفحه را تازه کنید.");
  }
}
