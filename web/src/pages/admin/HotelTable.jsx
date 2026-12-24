import { useLanguage } from "../../lib/LanguageContext";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/StatusBadge";
import { formatDate } from "../../lib/format";

// Table of hotel applications (Figma "Hotel table"). `columns` picks which optional columns to show.
export default function HotelTable({ hotels, columns = ["owner", "location", "submitted", "status"], dateColumn, actionLabel = "View Details" }) {
  const { t } = useLanguage();
  const head = {
    owner: "Owner",
    location: "Location",
    submitted: "Submitted on",
    reviewed: dateColumn || "Reviewed on",
    status: "Status",
  };
  return (
    <div className="overflow-x-auto">
    <table className="w-full min-w-[720px] table-fixed text-left">
      <thead>
        <tr className="h-12 bg-panel text-xs font-medium leading-[18px] text-muted">
          <th className="w-[25%] pl-6 font-medium">{t("Hotel name")}</th>
          {columns.map((c) => <th key={c} className="px-4 font-medium">{head[c]}</th>)}
          <th className="w-[160px] pr-6 font-medium">{t("Action")}</th>
        </tr>
      </thead>
      <tbody>
        {hotels.map((h) => (
          <tr key={h._id} className="h-16 [&>td]:border-b [&>td]:border-line">
            <td className="pl-6">
              <div className="truncate text-[13px] font-medium leading-5 text-ink">{h.name}</div>
              <div className="mt-0.5 text-[10px] leading-[15px] text-muted">{h.applicationId}</div>
            </td>
            {columns.map((c) => (
              <td key={c} className="truncate px-4 text-xs leading-[18px] text-ink">
                {c === "owner" && (h.owner?.name || "—")}
                {c === "location" && h.district}
                {c === "submitted" && formatDate(h.createdAt)}
                {c === "reviewed" && formatDate(h.reviewedAt)}
                {c === "status" && <StatusBadge status={h.approvalStatus} />}
              </td>
            ))}
            <td className="pr-6">
              <Link to={`/admin/hotels/${h.slug}`} className="btn-primary h-9 w-[130px] text-xs">{actionLabel}</Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
