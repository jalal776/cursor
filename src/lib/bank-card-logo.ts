import banksFile from "iran-bank-card/data/banks.json";
import type { Bank } from "iran-bank-card";

import { toEnglishDigits } from "@/lib/iran-mobile";
import ansar from "iran-bank-card/logos/ansar.svg?url";
import bankmarkazi from "iran-bank-card/logos/bankmarkazi.svg?url";
import blu from "iran-bank-card/logos/blu.svg?url";
import day from "iran-bank-card/logos/day.svg?url";
import eghtesad from "iran-bank-card/logos/eghtesad.svg?url";
import gardeshgari from "iran-bank-card/logos/gardeshgari.svg?url";
import ghavvamin from "iran-bank-card/logos/ghavvamin.svg?url";
import hekmat from "iran-bank-card/logos/hekmat.svg?url";
import iranzamin from "iran-bank-card/logos/iranzamin.svg?url";
import karafarin from "iran-bank-card/logos/karafarin.svg?url";
import keshavarzi from "iran-bank-card/logos/keshavarzi.svg?url";
import khavar from "iran-bank-card/logos/khavar.svg?url";
import maskan from "iran-bank-card/logos/maskan.svg?url";
import mehreghtesad from "iran-bank-card/logos/mehreghtesad.svg?url";
import mehriran from "iran-bank-card/logos/mehriran.svg?url";
import mellat from "iran-bank-card/logos/mellat.svg?url";
import melli from "iran-bank-card/logos/melli.svg?url";
import pasargad from "iran-bank-card/logos/pasargad.svg?url";
import post from "iran-bank-card/logos/post.svg?url";
import refahkargaran from "iran-bank-card/logos/refahkargaran.svg?url";
import resalat from "iran-bank-card/logos/resalat.svg?url";
import saderat from "iran-bank-card/logos/saderat.svg?url";
import saman from "iran-bank-card/logos/saman.svg?url";
import sanatmadan from "iran-bank-card/logos/sanatmadan.svg?url";
import sarmaye from "iran-bank-card/logos/sarmaye.svg?url";
import sepah from "iran-bank-card/logos/sepah.svg?url";
import shahr from "iran-bank-card/logos/shahr.svg?url";
import sina from "iran-bank-card/logos/sina.svg?url";
import tejarat from "iran-bank-card/logos/tejarat.svg?url";
import tose from "iran-bank-card/logos/tose.svg?url";
import tosesaderat from "iran-bank-card/logos/tosesaderat.svg?url";
import tosetaavon from "iran-bank-card/logos/tosetaavon.svg?url";

const LOGO_URL: Record<string, string> = {
  "ansar.svg": ansar,
  "bankmarkazi.svg": bankmarkazi,
  "blu.svg": blu,
  "day.svg": day,
  "eghtesad.svg": eghtesad,
  "gardeshgari.svg": gardeshgari,
  "ghavvamin.svg": ghavvamin,
  "hekmat.svg": hekmat,
  "iranzamin.svg": iranzamin,
  "karafarin.svg": karafarin,
  "keshavarzi.svg": keshavarzi,
  "khavar.svg": khavar,
  "maskan.svg": maskan,
  "mehreghtesad.svg": mehreghtesad,
  "mehriran.svg": mehriran,
  "mellat.svg": mellat,
  "melli.svg": melli,
  "pasargad.svg": pasargad,
  "post.svg": post,
  "refahkargaran.svg": refahkargaran,
  "resalat.svg": resalat,
  "saderat.svg": saderat,
  "saman.svg": saman,
  "sanatmadan.svg": sanatmadan,
  "sarmaye.svg": sarmaye,
  "sepah.svg": sepah,
  "shahr.svg": shahr,
  "sina.svg": sina,
  "tejarat.svg": tejarat,
  "tose.svg": tose,
  "tosesaderat.svg": tosesaderat,
  "tosetaavon.svg": tosetaavon,
};

/**
 * Bank for this card number, using the BIN table shipped in iran-bank-card.
 * The package function reads that file with node:fs, so the browser uses the JSON export.
 */
export function resolveBankByCard(cardNumber: string): Bank | null {
  if (!cardNumber.trim()) {
    return null;
  }
  const digits = toEnglishDigits(cardNumber).replace(/\D/g, "");
  const bankId = banksFile.bins[digits.slice(0, 6) as keyof typeof banksFile.bins];
  if (!bankId) {
    return null;
  }
  const id =
    bankId === "saman" && banksFile.bluBins.includes(digits.slice(0, 8) as (typeof banksFile.bluBins)[number])
      ? "blu"
      : bankId;
  const record = banksFile.banks[id as keyof typeof banksFile.banks];
  if (!record) {
    return null;
  }
  return { id, nameFa: record.nameFa, logoFile: record.logoFile };
}

/** URL of the logo shipped in iran-bank-card, or null when the file is missing. */
export function bankLogoUrl(bank: Bank): string | null {
  return LOGO_URL[bank.logoFile] ?? null;
}
