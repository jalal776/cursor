const tehranDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "short",
  day: "numeric",
});

const tehranClock = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
});

const tehranDayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const RECENT_DAY_LIMIT = 7;

/** Jalali day and month, then clock. A relative day is appended only for the past week. */
export function formatTehranDate(utcIso: string, now: Date = new Date()): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const clock = tehranClock.format(date);
  const target = jalaliParts(date);
  const current = jalaliParts(now);
  const calendar =
    target.year === current.year
      ? `${target.day} ${target.month}`
      : `${target.day} ${target.month} ${target.year}`;
  const dated = `${calendar}، ساعت ${clock}`;
  const days = daysBefore(date, now);
  if (days < 0 || days >= RECENT_DAY_LIMIT) {
    return dated;
  }
  return `${dated}، ${relativeDay(days)}`;
}

function relativeDay(days: number): string {
  if (days === 0) {
    return "امروز";
  }
  if (days === 1) {
    return "دیروز";
  }
  return `${days.toLocaleString("fa-IR")} روز پیش`;
}

function daysBefore(date: Date, now: Date): number {
  const target = Date.parse(`${tehranDayKey.format(date)}T00:00:00Z`);
  const current = Date.parse(`${tehranDayKey.format(now)}T00:00:00Z`);
  return Math.round((current - target) / 86_400_000);
}

function jalaliParts(date: Date): { year: string; month: string; day: string } {
  const parts = tehranDate.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return { year: read("year"), month: read("month"), day: read("day") };
}
