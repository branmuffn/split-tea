// The months of the chart: up to the present one, or up to the latest expense when that is later (a trip booked ahead),
// 12 at most, starting with the first one that has an expense. All as YYYY-MM.
export function chartMonths(used: string[], since = "", now = new Date()): string[] {
  const present = now.toISOString().slice(0, 7);
  const end = used.reduce((a, b) => (b > a ? b : a), present);
  const [year, month] = end.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, k) => new Date(Date.UTC(year, month - 12 + k, 1)).toISOString().slice(0, 7));
  const first = used.length ? used.reduce((a, b) => (b < a ? b : a)) : present;
  return months.filter((m) => m >= first && (!since || m >= since.slice(0, 7)));
}
