import { useLanguage } from "../lib/LanguageContext";
// Status label. Matches the Figma badge: 82×26, 5px corners, grey for pending/rejected, green for verified.
const styles = {
  pending: ["Pending", "bg-neutral-soft text-neutral-ink"],
  approved: ["Verified", "bg-verified-soft text-verified"],
  verified: ["Verified", "bg-verified-soft text-verified"],
  rejected: ["Rejected", "bg-neutral-soft text-neutral-ink"],
  confirmed: ["Confirmed", "bg-neutral-soft text-neutral-ink"],
  checked_in: ["Checked in", "bg-verified-soft text-verified"],
  checked_out: ["Checked out", "bg-neutral-soft text-neutral-ink"],
  cancelled: ["Cancelled", "bg-rejected-soft text-rejected"],
  paid: ["Paid", "bg-verified-soft text-verified"],
  unpaid: ["Unpaid", "bg-pending-soft text-pending"],
  published: ["Published", "bg-verified-soft text-verified"],
  draft: ["Draft", "bg-neutral-soft text-neutral-ink"],
  sent: ["Delivered", "bg-verified-soft text-verified"],
  sending: ["Sending", "bg-pending-soft text-pending"],
  failed: ["Not delivered", "bg-rejected-soft text-rejected"],
  not_sent: ["Inbox only", "bg-neutral-soft text-neutral-ink"],
  active: ["Active", "bg-verified-soft text-verified"],
  disabled: ["Disabled", "bg-rejected-soft text-rejected"],
  room_available: ["Ready", "bg-verified-soft text-verified"],
  room_occupied: ["Guest staying", "bg-neutral-soft text-neutral-ink"],
  room_cleaning: ["To clean", "bg-pending-soft text-pending"],
  room_maintenance: ["Maintenance", "bg-rejected-soft text-rejected"],
  failed_payment: ["Declined", "bg-rejected-soft text-rejected"],
};

export default function StatusBadge({ status, className = "" }) {
  const { t } = useLanguage();
  const [label, cls] = styles[status] || [status, "bg-neutral-soft text-neutral-ink"];
  return (
    <span className={`inline-flex h-[26px] min-w-[82px] items-center whitespace-nowrap rounded-[5px] px-3 text-[11px] font-medium leading-[17px] ${cls} ${className}`}>
      {t(label)}
    </span>
  );
}

// Larger outlined status shown next to the hotel name on the details page
export function StatusPill({ status }) {
  const { t } = useLanguage();
  const [label] = styles[status] || [status];
  return (
    <span className="inline-flex h-[30px] w-[118px] items-center rounded-[5px] border border-line bg-panel px-4 text-xs font-medium leading-[18px] text-muted">
      {t(label)}
    </span>
  );
}
