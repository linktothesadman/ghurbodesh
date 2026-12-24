import { useLanguage } from "../../lib/LanguageContext";
import { Link, useOutletContext } from "react-router-dom";
import { useApi } from "../../lib/useApi";
import { useSession } from "../../lib/SessionContext";
import { formatLongDate } from "../../lib/format";
import { Loading, ErrorNote, Empty } from "../../components/States";
import HotelTable from "./HotelTable";
import FigmaIcon from "../../components/FigmaIcon";

const cards = [
  { key: "total", label: "Total Hotels", note: "All applications", icon: "building", tone: "text-muted" },
  { key: "pending", label: "Pending", note: "Awaiting your review", icon: "applications", tone: "text-muted" },
  { key: "verified", label: "Verified", note: "Approved hotel partners", icon: "verified", tone: "text-brand" },
  { key: "rejected", label: "Rejected", note: "Not approved", icon: "rejected", tone: "text-muted" },
];

export default function Dashboard() {
  const { t } = useLanguage();
  const { user } = useSession();
  const { stats } = useOutletContext();
  const recent = useApi("/api/admin/hotels?status=all&limit=6");

  return (
    <div>
      <div className="flex flex-col-reverse justify-between sm:flex-row">
        <div>
          <div className="eyebrow">{t("Overview")}</div>
          <h2 className="page-title mt-[9px]">{t("Dashboard")}</h2>
          <p className="mt-1.5 text-sm leading-[21px] text-muted">Welcome back, {user?.name.split(" ")[0]}. Here’s your hotel application overview.</p>
        </div>
        <div className="whitespace-nowrap text-xs leading-[18px] text-muted sm:mt-[43px]">{formatLongDate(new Date())}</div>
      </div>

      <ErrorNote error={stats.error} onRetry={stats.reload} className="mt-6" />
      <div className="mt-[34px] grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.key} className="panel h-[140px] px-[19px] pt-[17px]">
            <div className="flex items-start justify-between">
              <div className="text-[13px] font-medium leading-5 text-muted">{c.label}</div>
              <FigmaIcon name={c.icon} className={c.tone} />
            </div>
            <div className="mt-2 text-[32px] font-semibold leading-[48px] text-ink">{stats.data ? stats.data.stats[c.key] : "–"}</div>
            <div className="mt-2.5 text-xs leading-[18px] text-muted">{c.note}</div>
          </div>
        ))}
      </div>

      <section className="mt-[38px]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold leading-[27px] text-ink">{t("Recent applications")}</h3>
            <p className="mt-[5px] text-[13px] leading-5 text-muted">The latest hotels joining GhurboDesh.</p>
          </div>
          <Link to="/admin/all" className="btn-secondary mt-0.5 h-9 w-[180px] text-xs text-ink">{t("View all applications")}</Link>
        </div>
        <div className="card mt-4 overflow-hidden">
          {recent.loading && <Loading />}
          <ErrorNote error={recent.error} onRetry={recent.reload} className="m-4" />
          {recent.data && (recent.data.hotels.length ? (
            <>
              <HotelTable hotels={recent.data.hotels} columns={["owner", "location", "status"]} actionLabel="View" />
              <div className="flex justify-between px-6 py-5 text-xs leading-[18px] text-muted">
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
