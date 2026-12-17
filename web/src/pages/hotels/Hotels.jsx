import { useLanguage } from "../../lib/LanguageContext";
import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import HotelMap from "./HotelMap";
import Icon from "../../components/Icon";
import Stars from "../../components/Stars";
import CompareTray from "../../components/CompareTray";
import HeartButton from "../../components/HeartButton";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { qs } from "../../lib/api";
import { taka } from "../../lib/format";
import { MAX_COMPARE, useCompare } from "../../lib/CompareContext";

const DISTRICTS = ["Cox's Bazar", "Dhaka", "Sylhet", "Moulvibazar", "Chattogram", "Bandarban", "Khulna", "Rajshahi", "Rangpur", "Patuakhali", "Chandpur"];

export default function Hotels() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const filters = {
    district: params.get("district") || "",
    minStars: params.get("minStars") || "",
    maxPrice: params.get("maxPrice") || "",
    sort: params.get("sort") || "rating",
  };
  const setFilter = (k, v) => {
    const next = { ...filters, [k]: v };
    setParams(Object.fromEntries(Object.entries(next).filter(([, val]) => val)));
  };

  const list = useApi(`/api/hotels${qs(filters)}`);
  const compare = useCompare();
  const [view, setView] = useState("list");

  return (
    <div className="space-y-6 pb-24">
      <div>
        <div className="eyebrow">{t("Find a place to stay")}</div>
        <h1 className="page-title mt-1">{t("Verified hotels")}</h1>
        <p className="mt-1 text-[15px] text-muted">Pick up to {MAX_COMPARE} hotels and compare them side by side.</p>
      </div>

      <div className="card grid grid-cols-2 gap-4 p-5 md:grid-cols-4">
        <label>
          <span className="text-xs text-muted">{t("District")}</span>
          <select className="input mt-1" value={filters.district} onChange={(e) => setFilter("district", e.target.value)}>
            <option value="">{t("All districts")}</option>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label>
          <span className="text-xs text-muted">{t("Star rating")}</span>
          <select className="input mt-1" value={filters.minStars} onChange={(e) => setFilter("minStars", e.target.value)}>
            <option value="">{t("Any")}</option>
            {[3, 4, 5].map((s) => <option key={s} value={s}>{s}+ stars</option>)}
          </select>
        </label>
        <label>
          <span className="text-xs text-muted">{t("Max price per night")}</span>
          <select className="input mt-1" value={filters.maxPrice} onChange={(e) => setFilter("maxPrice", e.target.value)}>
            <option value="">{t("Any price")}</option>
            {[3000, 5000, 8000, 12000].map((p) => <option key={p} value={p}>Up to {taka(p)}</option>)}
          </select>
        </label>
        <label>
          <span className="text-xs text-muted">{t("Sort by")}</span>
          <select className="input mt-1" value={filters.sort} onChange={(e) => setFilter("sort", e.target.value)}>
            <option value="rating">{t("Guest rating")}</option>
            <option value="price">{t("Lowest price")}</option>
            <option value="stars">{t("Star rating")}</option>
            <option value="distance">{t("Closest to centre")}</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted">
          {t("Explore hotels by list or location.")}
        </div>
        <div className="flex gap-2">
          <button
            className={view === "list" ? "btn-primary" : "btn-secondary"}
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            {t("List View")}
          </button>
          <button
            className={view === "map" ? "btn-primary" : "btn-secondary"}
            aria-pressed={view === "map"}
            onClick={() => setView("map")}
          >
            {t("Map View")}
          </button>
        </div>
      </div>

      {list.loading && (view === "map" || !list.data) && <Loading />}
      <ErrorNote error={list.error} onRetry={list.reload} />
      {view === "map" && list.data && !list.loading && (
        <HotelMap hotels={list.data.hotels} />
      )}

      {view === "list" && list.data && (list.data.hotels.length ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.data.hotels.map((h) => {
            const picked = compare.has(h._id);
            const blocked = !picked && compare.isFull;
            return (
              <article key={h._id} className={`card flex flex-col overflow-hidden transition-shadow ${picked ? "ring-2 ring-brand" : "hover:shadow-md"}`}>
                <div className="relative grid h-40 shrink-0 place-items-center overflow-hidden bg-brand-soft text-brand">
                  {h.images?.[0] ? <img
                      src={h.images[0]}
                      alt={`${h.name} cover photo`}
                      className="absolute inset-0 h-full w-full object-cover"
                    /> : <Icon name="hotel" size={40} strokeWidth={1.2} />}
                  <HeartButton type="hotel" id={h._id} name={h.name} className="absolute right-3 top-3" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-[17px] font-semibold text-ink"><Link to={`/hotels/${h.slug}`} className="hover:text-brand">{h.name}</Link></h2>
                    {h.guestRating > 0 && <span className="rounded-[8px] bg-brand px-2 py-1 text-xs font-bold text-white">{h.guestRating.toFixed(1)}</span>}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[13px] text-muted">
                    <Stars count={h.starRating} /> <span>·</span> <Icon name="pin" size={14} /> {h.district}
                  </div>
                  <Link to={`/hotels/${h.slug}/reviews`} className="mt-2 inline-flex items-center gap-1 text-[13px] text-ink-2 hover:text-brand">
                    {h.verifiedReviewCount ? (
                      <><span className="text-pending">★</span><span className="font-semibold">{h.verifiedRating.toFixed(1)}</span><span className="text-muted">· {h.verifiedReviewCount} verified review{h.verifiedReviewCount > 1 ? "s" : ""}</span></>
                    ) : <span className="text-muted">{t("No verified reviews yet")}</span>}
                  </Link>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {h.amenities.slice(0, 4).map((a) => <span key={a} className="rounded-full bg-page px-2.5 py-1 text-[11px] text-ink-2">{a}</span>)}
                    {h.amenities.length > 4 && <span className="px-1 py-1 text-[11px] text-muted">+{h.amenities.length - 4} more</span>}
                  </div>
                  <div className="mt-auto flex items-end justify-between pt-5">
                    <div>
                      <div className="text-[11px] text-muted">{t("From")}</div>
                      <div className="text-lg font-bold text-ink">{taka(h.startingPrice)}<span className="text-xs font-normal text-muted"> {t("/ night")}</span></div>
                    </div>
                    <button className={picked ? "btn-primary" : "btn-secondary"} disabled={blocked} onClick={() => compare.toggle(h)}
                      title={blocked ? `You can compare up to ${MAX_COMPARE} hotels` : undefined} aria-pressed={picked}>
                      <Icon name={picked ? "check" : "plus"} size={16} /> {t(picked ? "Added" : "Compare")}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : <Empty title="No hotels match these filters">Try another district or a higher price.</Empty>)}

      <CompareTray />
    </div>
  );
}
