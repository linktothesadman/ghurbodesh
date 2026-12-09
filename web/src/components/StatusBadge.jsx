// Coloured pill for a status. Hotel "approved" is shown as "Verified", as in the design.
const styles = {
  pending: ["Pending", "bg-pending-soft text-pending"],
  approved: ["Verified", "bg-verified-soft text-verified"],
  verified: ["Verified", "bg-verified-soft text-verified"],
  rejected: ["Rejected", "bg-rejected-soft text-rejected"],
  confirmed: ["Confirmed", "bg-info-soft text-info"],
  checked_in: ["Checked in", "bg-verified-soft text-verified"],
  checked_out: ["Checked out", "bg-line-soft text-ink-2"],
  cancelled: ["Cancelled", "bg-rejected-soft text-rejected"],
};

export default function StatusBadge({ status, className = "" }) {
  const [label, cls] = styles[status] || [status, "bg-line-soft text-ink-2"];
  return (
    <span className={`inline-flex h-[26px] min-w-[82px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold ${cls} ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
