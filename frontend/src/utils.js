export function fmtDate(iso, long = false) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', long
    ? { day: 'numeric', month: 'long', year: 'numeric' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

export const money = (n) => (n == null ? '' : `৳${Number(n).toLocaleString('en-IN')}`);
