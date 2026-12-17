import { useLanguage } from "../../lib/LanguageContext";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import FigmaIcon from "../../components/FigmaIcon";
import Pagination from "../../components/Pagination";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { qs } from "../../lib/api";
import HotelTable from "./HotelTable";

// One page per status: pending applications, verified hotels, rejected hotels, or all
const VIEWS = {
  pending: {
    title: "Pending applications", subtitle: "Review new hotel applications and verify their information.",
    count: (n) => `${n} pending`, columns: ["owner", "location", "submitted", "status"],
  },
  approved: {
    title: "Verified hotels", subtitle: "Approved hotel partners ready to welcome travellers.",
    count: (n) => `${n} verified`, columns: ["location", "reviewed", "status"], dateColumn: "Approval date",
  },
  rejected: {
    title: "Rejected hotels", subtitle: "Applications that did not meet the approval requirements.",
    count: (n) => `${n} rejected`, columns: ["location", "reviewed", "status"], dateColumn: "Rejection date",
  },
  all: {
    title: "All applications", subtitle: "Every hotel that has applied to join GhurboDesh.",
    count: (n) => `${n} total`, columns: ["owner", "location", "submitted", "status"],
  },
};

export default function HotelList({ status }) {
  const { t } = useLanguage();
  const view = VIEWS[status];
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const page = Number(params.get("page")) || 1;
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);

  // search as you type, with a short pause
  useEffect(() => {
    if (draft === q) return;
    const t = setTimeout(() => setParams(draft ? { q: draft } : {}), 300);
    return () => clearTimeout(t);
  }, [draft, q, setParams]);

  const list = useApi(`/api/admin/hotels${qs({ status, q, page, limit: 6 })}`);
  const d = list.data;

  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <div className="eyebrow">{t("Hotel management")}</div>
          <h2 className="page-title mt-[9px]">{view.title}</h2>
          <p className="mt-1.5 text-sm leading-[21px] text-muted">{view.subtitle}</p>
        </div>
        {d && <span className="mt-[31px] inline-flex h-[30px] min-w-[118px] items-center rounded-[5px] border border-line bg-panel px-3.5 text-xs leading-[18px] text-muted">{view.count(d.total)}</span>}
      </div>

      <label className="relative mt-[35px] block">
        <FigmaIcon name="search" className="pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2 text-muted" />
        <input className="input pl-[41px]" placeholder="Search by hotel name, owner or location" value={draft}
          onChange={(e) => setDraft(e.target.value)} />
      </label>

      <div className="card mt-6 overflow-hidden">
        {list.loading && !d && <Loading />}
        <ErrorNote error={list.error} onRetry={list.reload} className="m-4" />
        {d && (d.hotels.length ? (
          <>
            <HotelTable hotels={d.hotels} columns={view.columns} dateColumn={view.dateColumn} />
            <Pagination page={d.page} pages={d.pages} total={d.total} shown={d.hotels.length}
              onPage={(p) => setParams({ ...(q ? { q } : {}), page: String(p) })} />
          </>
        ) : (
          <Empty title={q ? `No hotels match “${q}”` : "Nothing here yet"}>
            {q ? "Try another name, owner or location." : "New applications will appear here."}
          </Empty>
        ))}
      </div>
    </div>
  );
}
