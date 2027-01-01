// Review 2026-12-21, L3: typing "26" in a computer's date box makes the year 0026. With Repeat on, that added hundreds of
// copies. Only real dates from 2000 to the end of next year are accepted, for expenses and payments.
export function dateError(date: string, now = new Date()): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return "Choose a date.";
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) return "Choose a date that exists.";
  const last = now.getUTCFullYear() + 1;
  if (Number(m[1]) < 2000 || Number(m[1]) > last) return `Choose a date between 2000 and ${last}.`;
  return null;
}

// "Oct 16, 2026" from a YYYY-MM-DD date column (no timezone shifting). Each way of writing is made once: a long list writes
// three dates per row, and making one took longer than everything else on the row (2027-01-02).
const writers = new Map<string, Intl.DateTimeFormat>();
export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  const key = JSON.stringify(opts);
  let w = writers.get(key);
  if (!w) writers.set(key, (w = new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" })));
  return w.format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}
