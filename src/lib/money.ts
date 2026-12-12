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
