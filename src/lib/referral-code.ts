import { toEnglishDigits } from "./iran-mobile";

export const REFERRAL_CODE_LENGTH = 5;

const STORAGE_KEY = "pending-referral-code";
const ALLOWED = /^[0-9A-TV-Z]+$/;

/** Strip spaces and hyphens, and fold the code to uppercase ASCII. */
export function cleanupReferralCode(value: string): string {
  return toEnglishDigits(value).trim().toUpperCase().replace(/[\s-]+/g, "");
}

/** Empty is allowed. A filled code must be 5 Crockford characters, with U rejected. */
export function readReferralInput(value: string): { code: string | null; error: string } {
  const code = cleanupReferralCode(value);
  if (!code) {
    return { code: null, error: "" };
  }
  if (code.length !== REFERRAL_CODE_LENGTH || !ALLOWED.test(code) || code.includes("U")) {
    return { code: null, error: "کد دعوت باید ۵ نویسه باشد. فاصله و خط تیره لازم نیست." };
  }
  return { code, error: "" };
}

/** Keep a captured invite until OTP verify. Invalid shapes stay editable. */
export function captureReferralCode(value: string | null | undefined): void {
  if (typeof window === "undefined") {
    return;
  }
  const code = cleanupReferralCode(value ?? "");
  if (!code) {
    return;
  }
  window.sessionStorage.setItem(STORAGE_KEY, code);
}

/** Invite waiting for the next OTP verify, or an empty string. */
export function readPendingReferralCode(): string {
  if (typeof window === "undefined") {
    return "";
  }
  return window.sessionStorage.getItem(STORAGE_KEY) ?? "";
}

/** Drop the pending invite after a successful OTP login. */
export function clearPendingReferralCode(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(STORAGE_KEY);
}

/** Public invite path for a server-issued code. */
export function invitePath(code: string): string {
  return `/invite/${encodeURIComponent(code)}`;
}
