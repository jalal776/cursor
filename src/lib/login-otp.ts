import { normalizeIranMobile } from "@/lib/iran-mobile";

export const OTP_LENGTH = 5;
export const DEMO_OTP = "12345";

const REQUEST_DELAY_MS = 700;

/** Pause so the button loader is visible. SMS is not sent in this foundation. */
function wait(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, REQUEST_DELAY_MS);
  });
}

/** Accept a normalized Iranian mobile. Rejects before the delay. */
export async function requestLoginCode(phone: string): Promise<void> {
  if (!normalizeIranMobile(phone)) {
    throw new Error("شماره موبایل معتبر نیست.");
  }
  await wait();
}

/** Accept the demo code only. The value is already digits. */
export async function verifyLoginCode(code: string): Promise<void> {
  if (code.length !== OTP_LENGTH) {
    throw new Error("کد پنج‌رقمی را کامل وارد کنید.");
  }
  await wait();
  if (code !== DEMO_OTP) {
    throw new Error("کد واردشده درست نیست.");
  }
}
