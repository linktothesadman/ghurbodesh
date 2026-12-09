import { Link } from "react-router-dom";
import StatusBadge from "../../components/StatusBadge";
import { formatDate } from "../../lib/format";

// Table of hotel applications. `columns` picks which optional columns to show.
export default function HotelTable({ hotels, columns = ["owner", "location", "submitted", "status"], dateColumn, actionLabel = "View Details" }) {
  const head = {
    owner: "Owner",
    location: "Location",
    submitted: "Submitted on",
    reviewed: dateColumn || "Reviewed on",
    status: "Status",
  };
  return (
    <table className="w-full table-fixed text-left">
      <thead>
        <tr className="h-12 border-b border-line bg-page/60 text-xs font-semibold text-muted">
          <th className="w-[28%] px-6 font-semibold">Hotel name</th>
          {columns.map((c) => <th key={c} className="px-4 font-semibold">{head[c]}</th>)}
          <th className="w-[160px] px-6 font-semibold">Action</th>
        </tr>
      </thead>
      <tbody>
        {hotels.map((h) => (
          <tr key={h._id} className="h-16 border-b border-line-soft last:border-0 hover:bg-page/50">
            <td className="px-6">
              <div className="truncate text-sm font-semibold text-ink">{h.name}</div>
              <div className="text-[11px] text-muted">{h.applicationId}</div>
            </td>
            {columns.map((c) => (
              <td key={c} className="truncate px-4 text-[13px] text-ink-2">
                {c === "owner" && (h.owner?.name || "—")}
                {c === "location" && h.district}
                {c === "submitted" && formatDate(h.createdAt)}
                {c === "reviewed" && formatDate(h.reviewedAt)}
                {c === "status" && <StatusBadge status={h.approvalStatus} />}
              </td>
            ))}
            <td className="px-6">
              <Link to={`/admin/hotels/${h.slug}`} className="btn-secondary h-9 w-[130px] text-[13px]">{actionLabel}</Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
