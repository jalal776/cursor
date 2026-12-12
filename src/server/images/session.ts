import { createHmac, timingSafeEqual } from "node:crypto";

export const IMAGE_SESSION_COOKIE = "image_session";

const PHONE = /^09\d{9}$/;

/** Require a configured secret. There is no insecure fallback. */
function secret(): string {
  const value = process.env.IMAGE_UPLOAD_SECRET;
  if (!value || value.length < 16) {
    throw new Error("IMAGE_UPLOAD_SECRET is missing");
  }
  return value;
}

/** Sign a normalized mobile so the cookie can be checked later. */
export function signPhone(phone: string): string {
  const mac = createHmac("sha256", secret()).update(phone).digest("base64url");
  return `${phone}.${mac}`;
}

/** Read the phone from a cookie token, or null when the signature does not match. */
export function readPhone(token: string | undefined): string | null {
  if (!token) {
    return null;
  }
  const dot = token.lastIndexOf(".");
  if (dot <= 0) {
    return null;
  }
  const phone = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  if (!PHONE.test(phone)) {
    return null;
  }
  const expected = createHmac("sha256", secret()).update(phone).digest("base64url");
  const actual = Buffer.from(mac);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) {
    return null;
  }
  return phone;
}

/** Find this app's session cookie in a raw Cookie header. */
export function phoneFromCookieHeader(header: string | null): string | null {
  if (!header) {
    return null;
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const name = part.slice(0, separator).trim();
    if (name !== IMAGE_SESSION_COOKIE) {
      continue;
    }
    return readPhone(decodeURIComponent(part.slice(separator + 1).trim()));
  }
  return null;
}

/** HttpOnly cookie for the signed phone. */
export function sessionCookie(phone: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${IMAGE_SESSION_COOKIE}=${signPhone(phone)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure}`;
}
