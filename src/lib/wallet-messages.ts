import { AuthApiError, retryAfterSeconds } from "@/lib/api-client";

const MESSAGES: Record<string, string> = {
  AMOUNT_INVALID: "مبلغ باید بین ۱۰۰ تا ۱۰۰٬۰۰۰٬۰۰۰ تومان باشد.",
  DESCRIPTION_INVALID: "توضیح پرداخت را وارد کنید. حداکثر ۵۰۰ نویسه.",
  CARD_INVALID: "شماره کارت ۱۶ رقمی را وارد کنید.",
  INVALID_INPUT: "ورودی را بررسی کنید و دوباره تلاش کنید.",
  UNAUTHENTICATED: "برای ادامه وارد شوید.",
  TEAM_FORBIDDEN: "فقط مالک کیف پول می‌تواند این کار را انجام دهد.",
  CSRF_REJECTED: "نشست امنیتی تازه شد. دوباره تلاش کنید.",
  WALLET_NOT_FOUND: "این کیف پول پیدا نشد یا عضو آن نیستید.",
  INSUFFICIENT_BALANCE: "موجودی برای برگشت این پرداخت کافی نیست.",
  REVERSE_NOT_ALLOWED: "این ردیف قابل برگشت نیست.",
  REVERSE_WINDOW_EXPIRED: "مهلت ۳۰ دقیقه‌ای برگشت تمام شده است. درخواست بازپرداخت ثبت کنید.",
  ALREADY_REVERSED: "این پرداخت قبلاً برگشت خورده است.",
  REFUND_NOT_ALLOWED: "برای این ردیف نمی‌توان بازپرداخت خواست.",
  ALREADY_REFUNDED: "برای این پرداخت قبلاً درخواست بازپرداخت ثبت شده است.",
  RATE_LIMITED: "تلاش‌های پرداخت زیاد بوده است. کمی بعد دوباره امتحان کنید.",
  GATEWAY_REJECTED: "درگاه پرداخت درخواست را نپذیرفت. دوباره تلاش کنید.",
  GATEWAY_UNAVAILABLE: "درگاه پرداخت موقتاً در دسترس نیست. کمی بعد تلاش کنید.",
  SERVICE_UNAVAILABLE: "سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید.",
  INTERNAL: "کار کیف پول انجام نشد. دوباره تلاش کنید.",
};

const RETURN_MESSAGES: Record<string, string> = {
  PAYMENT_NOT_VERIFIED: "پرداخت لغو شد یا تأیید نشد. موجودی تغییر نکرد.",
  ATTEMPT_NOT_FOUND: "نشست پرداخت پیدا نشد. اگر مبلغ کم شده، با پشتیبانی تماس بگیرید.",
  INVALID_CALLBACK_SIGNATURE: "بازگشت از درگاه رد شد. اگر پرداخت کرده‌اید با پشتیبانی تماس بگیرید.",
  AMOUNT_MISMATCH: "مبلغ درگاه با درخواست یکی نبود. موجودی تغییر نکرد.",
  GATEWAY_UNAVAILABLE: "تأیید پرداخت هنوز ممکن نشد. کمی بعد موجودی را تازه کنید.",
};

/** Map a wallet API code to a Persian sentence the user can act on. */
export function walletErrorMessage(error: unknown, fallback = MESSAGES.INTERNAL): string {
  if (!(error instanceof AuthApiError)) {
    return fallback;
  }
  const base = MESSAGES[error.code] ?? fallback;
  if (!error.retryAfter) {
    return base;
  }
  const seconds = retryAfterSeconds(error.retryAfter, 0);
  if (seconds <= 0) {
    return base;
  }
  return `${base} ${seconds.toLocaleString("fa-IR")} ثانیه دیگر تلاش کنید.`;
}

/** Map the payment return query to a Persian result. */
export function paymentReturnMessage(payment: string, code: string): string {
  if (payment === "success" && code === "OK") {
    return "پرداخت تأیید شد. موجودی پس از ثبت درگاه به‌روز می‌شود.";
  }
  return RETURN_MESSAGES[code] ?? "پرداخت کامل نشد. موجودی را در حساب بررسی کنید.";
}
