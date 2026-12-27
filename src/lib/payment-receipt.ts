import { MAX_CHARGE_RIAL, MIN_CHARGE_RIAL, parseRialString } from "@/lib/money";

const CHARGE_KEY = "wallet-pending-charge";
const RESULT_KEY = "wallet-payment-result";
const RECEIPT_TTL_MS = 2 * 60 * 60 * 1000;
const ZARINPAL_HOSTS = new Set(["www.zarinpal.com", "sandbox.zarinpal.com", "zarinpal.com"]);
const PAYMENTS = new Set(["success", "failed"]);
const CODES = new Set([
  "OK",
  "PAYMENT_NOT_VERIFIED",
  "ATTEMPT_NOT_FOUND",
  "INVALID_CALLBACK_SIGNATURE",
  "AMOUNT_MISMATCH",
  "GATEWAY_UNAVAILABLE",
]);

export type PendingCharge = {
  attemptId: number;
  amountRial: string;
  description: string;
  walletId: number;
  walletName: string;
};

export type PaymentResult = {
  payment: "success" | "failed";
  code: string;
};

type Stored<T> = T & { savedAt: number };

/** Keep the charge details that Zarinpal will not send back to the app. */
export function savePendingCharge(charge: PendingCharge): void {
  writeStored(CHARGE_KEY, charge);
}

/** Read the charge saved before the gateway redirect. */
export function readPendingCharge(): PendingCharge | null {
  return readStored(CHARGE_KEY, readCharge);
}

/** Save the callback result so a refresh of the receipt page still has it. */
export function savePaymentResult(result: PaymentResult): void {
  writeStored(RESULT_KEY, result);
}

/** Read the last captured payment result. */
export function readPaymentResult(): PaymentResult | null {
  return readStored(RESULT_KEY, readResult);
}

/** Drop stored payment details after logout or after the user opens the account. */
export function clearPaymentReceipt(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(CHARGE_KEY);
  window.sessionStorage.removeItem(RESULT_KEY);
}

/** Send a fresh login back to the receipt only while that receipt is still open. */
export function signedInDestination(): "/payment/return" | "/account" {
  return readPaymentResult() || readPendingCharge() ? "/payment/return" : "/account";
}

/** Capture payment and code from the return URL, then drop them from the address bar. */
export function capturePaymentResult(): PaymentResult | null {
  if (typeof window === "undefined") {
    return null;
  }
  const params = new URLSearchParams(window.location.search);
  const payment = params.get("payment");
  if (payment) {
    const result = readResult({ payment, code: params.get("code") ?? "" });
    params.delete("payment");
    params.delete("code");
    const next = params.toString();
    window.history.replaceState(null, "", next ? `${window.location.pathname}?${next}` : window.location.pathname);
    if (result) {
      savePaymentResult(result);
    } else {
      window.sessionStorage.removeItem(RESULT_KEY);
    }
    return result;
  }
  return readPaymentResult();
}

/** Accept only the official Zarinpal StartPay URL before leaving the app. */
export function isZarinpalPaymentUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ZARINPAL_HOSTS.has(url.hostname) && url.pathname.startsWith("/pg/StartPay/");
  } catch {
    return false;
  }
}

function writeStored<T>(key: string, value: T): void {
  if (typeof window === "undefined") {
    return;
  }
  const stored: Stored<T> = { ...value, savedAt: Date.now() };
  window.sessionStorage.setItem(key, JSON.stringify(stored));
}

function readStored<T>(key: string, parse: (value: unknown) => T | null): T | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.sessionStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { savedAt?: unknown };
    if (typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > RECEIPT_TTL_MS) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    return parse(parsed);
  } catch {
    window.sessionStorage.removeItem(key);
    return null;
  }
}

function readCharge(value: unknown): PendingCharge | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<PendingCharge>;
  const amount = typeof record.amountRial === "string" ? parseRialString(record.amountRial) : null;
  const description = typeof record.description === "string" ? record.description.trim() : "";
  const walletName = typeof record.walletName === "string" ? record.walletName.trim() : "";
  if (
    !isId(record.attemptId) ||
    !isId(record.walletId) ||
    amount === null ||
    amount < MIN_CHARGE_RIAL ||
    amount > MAX_CHARGE_RIAL ||
    description.length < 1 ||
    description.length > 500 ||
    walletName.length < 1 ||
    walletName.length > 120
  ) {
    return null;
  }
  return {
    attemptId: record.attemptId,
    amountRial: amount.toString(),
    description,
    walletId: record.walletId,
    walletName,
  };
}

function readResult(value: unknown): PaymentResult | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<PaymentResult>;
  if (record.payment !== "success" && record.payment !== "failed") {
    return null;
  }
  if (typeof record.code !== "string" || !CODES.has(record.code) || !PAYMENTS.has(record.payment)) {
    return null;
  }
  if (record.payment === "success" && record.code !== "OK") {
    return null;
  }
  return { payment: record.payment, code: record.code };
}

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value < 1_000_000_000_000;
}
