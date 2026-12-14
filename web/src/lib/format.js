export const formatDate = (value, opts = { day: "2-digit", month: "short", year: "numeric" }) =>
  value ? new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", ...opts }) : "—";

export const formatLongDate = (value) => formatDate(value, { day: "numeric", month: "long", year: "numeric" });

export const formatTime = (value) =>
  value ? new Date(value).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }) : "—";

export const taka = (n) => (n === undefined || n === null ? "—" : `৳${Number(n).toLocaleString("en-IN")}`);

export const todayISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

// "2026-12-20" plus n days, as YYYY-MM-DD
export const addDaysISO = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
