const styles = {
  Pending: 'bg-gray-200 text-gray-600',
  Verified: 'bg-brand-light text-brand',
  Rejected: 'bg-gray-200 text-gray-700',
};

export default function StatusBadge({ status }) {
  return (
    <span className={`inline-block rounded px-3 py-1 text-[11px] font-medium ${styles[status] || styles.Pending}`}>
      {status}
    </span>
  );
}
