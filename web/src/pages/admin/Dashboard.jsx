import { Link, useOutletContext } from "react-router-dom";
import { useApi } from "../../lib/useApi";
import { ADMIN_NAME } from "../../lib/api";
import { formatLongDate } from "../../lib/format";
import { Loading, ErrorNote, Empty } from "../../components/States";
import HotelTable from "./HotelTable";

const cards = [
  { key: "total", label: "Total Hotels", note: "All applications", tone: "text-ink" },
  { key: "pending", label: "Pending", note: "Awaiting your review", tone: "text-pending" },
  { key: "verified", label: "Verified", note: "Approved hotel partners", tone: "text-verified" },
  { key: "rejected", label: "Rejected", note: "Not approved", tone: "text-rejected" },
];

export default function Dashboard() {
  const { stats } = useOutletContext();
  const recent = useApi("/api/admin/hotels?status=all&limit=6");

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <div className="eyebrow">Overview</div>
          <h2 className="page-title mt-1">Dashboard</h2>
          <p className="mt-1 text-[15px] text-muted">Welcome back, {ADMIN_NAME.split(" ")[0]}. Here’s your hotel application overview.</p>
        </div>
        <div className="text-[13px] text-muted">{formatLongDate(new Date())}</div>
      </div>

      <ErrorNote error={stats.error} onRetry={stats.reload} />
      <div className="grid grid-cols-2 gap-6 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.key} className="card flex h-[140px] flex-col justify-between p-6">
            <div className="text-sm font-medium text-ink-2">{c.label}</div>
            <div className={`text-[40px] font-bold leading-[48px] ${c.tone}`}>{stats.data ? stats.data.stats[c.key] : "–"}</div>
            <div className="text-xs text-muted">{c.note}</div>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h3 className="text-xl font-semibold text-ink">Recent applications</h3>
            <p className="text-sm text-muted">The latest hotels joining GhurboDesh.</p>
          </div>
          <Link to="/admin/all" className="btn-secondary h-9 text-[13px]">View all applications</Link>
        </div>
        <div className="card overflow-hidden">
          {recent.loading && <Loading />}
          <ErrorNote error={recent.error} onRetry={recent.reload} className="m-4" />
          {recent.data && (recent.data.hotels.length ? (
            <>
              <HotelTable hotels={recent.data.hotels} columns={["owner", "location", "status"]} actionLabel="View" />
              <div className="flex justify-between px-6 py-4 text-[13px] text-muted">
                <span>Showing {recent.data.hotels.length} of {recent.data.total} hotels</span>
                <span>Page 1</span>
              </div>
            </>
          ) : <Empty title="No applications yet" />)}
        </div>
      </section>
    </div>
  );
}
