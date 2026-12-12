const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const IRAN_MOBILE_LENGTH = 11;
export const IRAN_MOBILE_EXAMPLE = "۰۹۱۲ ۳۴۵ ۶۷۸۹";

/** 11 digits plus the two spaces in 0912 345 6789. */
export const IRAN_MOBILE_INPUT_MAX = 13;

/** Map Persian and Arabic-Indic digits to ASCII digits. */
export function toEnglishDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (char) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(char);
    if (persianIndex >= 0) {
      return String(persianIndex);
    }
    return String(ARABIC_DIGITS.indexOf(char));
  });
}

/** Map ASCII digits to Persian digits. Other characters stay as they are. */
export function toPersianDigits(value: string): string {
  return value.replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

/** Digits only, a leading zero, grouped as 0912 345 6789, shown in Persian. */
export function formatIranMobileInput(value: string): string {
  let digits = toEnglishDigits(value).replace(/\D/g, "");

  if (digits.startsWith("0098")) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith("98")) {
    digits = `0${digits.slice(2)}`;
  }

  if (digits.length > 0 && !digits.startsWith("0")) {
    digits = `0${digits}`;
  }

  const trimmed = digits.slice(0, IRAN_MOBILE_LENGTH);
  const groups = [trimmed.slice(0, 4), trimmed.slice(4, 7), trimmed.slice(7)].filter(Boolean);

  return toPersianDigits(groups.join(" "));
}

/** Keep an Iranian mobile as 09xxxxxxxxx, or an empty string when it cannot be. */
export function normalizeIranMobile(value: string): string {
  let digits = toEnglishDigits(value).replace(/\D/g, "");

  if (digits.startsWith("0098")) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith("98")) {
    digits = `0${digits.slice(2)}`;
  }

  return /^09\d{9}$/.test(digits) ? digits : "";
}
