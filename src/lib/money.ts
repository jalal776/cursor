import { toEnglishDigits, toPersianDigits } from "@/lib/iran-mobile";

/** Store Rial, show Toman. 1 Toman = 10 Rial. */
export function tomanToRial(toman: number): number {
  return toman * 10;
}

/** Group Toman digits by three with a comma, from a stored Rial amount. */
export function formatTomanFromRial(rial: number): string {
  const toman = Math.trunc(rial / 10);
  return toman.toLocaleString("en-US");
}

const RIAL_PATTERN = /^-?\d+$/;
export const MIN_CHARGE_RIAL = BigInt(1000);
export const MAX_CHARGE_RIAL = BigInt(1_000_000_000);

/** Parse a rial amount string from the wallet API. Invalid text becomes null. */
export function parseRialString(value: string): bigint | null {
  if (!RIAL_PATTERN.test(value)) {
    return null;
  }
  return BigInt(value);
}

/** Convert a toman integer to a rial digit string for the wallet API. */
export function tomanToRialString(toman: number): string {
  return (BigInt(toman) * BigInt(10)).toString();
}

/** Group toman digits from a rial string. Reverse rows keep the minus sign. */
export function formatTomanFromRialString(rial: string): string {
  const value = parseRialString(rial);
  if (value === null) {
    return "0";
  }
  const negative = value < BigInt(0);
  const toman = (negative ? -value : value) / BigInt(10);
  const grouped = toman.toLocaleString("en-US");
  return negative ? `−${grouped}` : grouped;
}

/** True when a toman amount converts to a charge inside the gateway limits. */
export function isChargeToman(toman: number): boolean {
  const rial = BigInt(toman) * BigInt(10);
  return rial >= MIN_CHARGE_RIAL && rial <= MAX_CHARGE_RIAL;
}

/** Read a Toman amount. Empty or zero becomes null. */
export function parseTomanInput(value: string): number | null {
  const digits = toEnglishDigits(value).replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) {
    return null;
  }
  const toman = Number(digits);
  if (!Number.isSafeInteger(toman) || toman <= 0) {
    return null;
  }
  return toman;
}

const RLI = "\u2067";
const LRI = "\u2066";
const PDI = "\u2069";

/** «تومان» on the left, one space, then the grouped Persian amount. */
export function formatTomanInput(value: string): string {
  const toman = parseTomanInput(value);
  if (toman === null) {
    return "";
  }
  const digits = toPersianDigits(toman.toLocaleString("en-US"));
  return `${RLI}تومان${PDI} ${LRI}${digits}${PDI}`;
}

/** Placeholder with the same left-to-right order as a typed amount. */
export const TOMAN_AMOUNT_PLACEHOLDER = `${RLI}تومان${PDI} ${LRI}۱۲۰,۰۰۰${PDI}`;

/** Caret stays on the last digit, before the closing isolate mark. */
export function tomanInputCaret(formatted: string): number {
  return formatted.endsWith(PDI) ? formatted.length - 1 : formatted.length;
}
