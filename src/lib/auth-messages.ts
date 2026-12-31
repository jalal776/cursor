import { AuthApiError, retryAfterSeconds } from "@/lib/auth-api";

const MESSAGES: Record<string, string> = {
  INVALID_PHONE: "شماره موبایل معتبر نیست. مثال: ۰۹۱۲ ۳۴۵ ۶۷۸۹",
  INVALID_INPUT: "ورودی را بررسی کنید. کد باید ۶ رقم باشد و رمز ۸ تا ۱۲۸ نویسه.",
  INVALID_CREDENTIALS: "شماره یا رمز عبور نادرست است.",
  OTP_INVALID: "کد واردشده درست نیست.",
  OTP_EXPIRED: "کد منقضی شده است. یک کد تازه بگیرید.",
  OTP_LOCKED: "تعداد کدهای نادرست زیاد است. کمی صبر کنید.",
  RESEND_COOLDOWN: "برای ارسال دوباره کمی صبر کنید.",
  RATE_LIMITED: "تلاش‌ها زیاد بوده است. کمی بعد دوباره امتحان کنید.",
  SMS_CAP_EXCEEDED: "سقف پیامک روزانه پر شده است. بعداً تلاش کنید.",
  SMS_SEND_FAILED: "ارسال پیامک انجام نشد. دوباره تلاش کنید.",
  CAPTCHA_REQUIRED: "تأیید امنیتی لازم است. دوباره تلاش کنید.",
  CAPTCHA_FAILED: "تأیید امنیتی ناموفق بود. دوباره تلاش کنید.",
  PASSWORD_REJECTED: "رمز باید ۸ تا ۱۲۸ نویسه باشد و از رمزهای رایج نباشد.",
  PASSWORD_ALREADY_SET: "این حساب از قبل رمز دارد.",
  RESET_TOKEN_INVALID: "کد یا توکن بازیابی نامعتبر یا منقضی است.",
  CSRF_REJECTED: "نشست امنیتی تازه شد. دوباره تلاش کنید.",
  UNAUTHENTICATED: "برای ادامه وارد شوید.",
  ACCOUNT_SUSPENDED: "این حساب تعلیق شده است.",
  ACCOUNT_DISABLED: "این حساب غیرفعال است.",
  STEP_UP_REQUIRED: "برای ادامه دوباره هویت را تأیید کنید.",
  SERVICE_UNAVAILABLE: "سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید.",
  INTERNAL: "ورود انجام نشد. دوباره تلاش کنید.",
  CURRENT_PASSWORD_INVALID: "رمز فعلی نادرست است.",
  PASSWORD_LOGIN_UNAVAILABLE: "این حساب رمز ندارد. با کد یک‌بارمصرف وارد شوید.",
  REFERRAL_CODE_INVALID: "کد دعوت معتبر نیست. آن را بررسی کنید و دوباره تلاش کنید.",
};

/** Map a stable API code to a Persian sentence the user can act on. */
export function authErrorMessage(
  error: unknown,
  fallback = MESSAGES.INTERNAL,
  options: { includeRetry?: boolean } = {},
): string {
  if (!(error instanceof AuthApiError)) {
    return fallback;
  }
  const base = MESSAGES[error.code] ?? fallback;
  if (options.includeRetry === false || !error.retryAfter) {
    return base;
  }
  const seconds = retryAfterSeconds(error.retryAfter, 0);
  if (seconds <= 0) {
    return base;
  }
  return `${base} ${formatWaitDuration(seconds)} دیگر تلاش کنید.`;
}

/** Show a wait as minutes and seconds, in Persian digits. */
export function formatWaitDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes <= 0) {
    return `${rest.toLocaleString("fa-IR")} ثانیه`;
  }
  if (rest === 0) {
    return `${minutes.toLocaleString("fa-IR")} دقیقه`;
  }
  return `${minutes.toLocaleString("fa-IR")} دقیقه و ${rest.toLocaleString("fa-IR")} ثانیه`;
}

/** True when the account cannot sign in and retry will not help. */
export function isBlockedAccount(error: unknown): boolean {
  return error instanceof AuthApiError && (error.code === "ACCOUNT_SUSPENDED" || error.code === "ACCOUNT_DISABLED");
}
