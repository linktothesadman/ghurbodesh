import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import PlaceCard from "../../components/PlaceCard";
import { Loading, ErrorNote } from "../../components/States";
import { useWishlist } from "../../lib/WishlistContext";
import { useSession } from "../../lib/SessionContext";

const TABS = [["all", "All"], ["hotel", "Hotels"], ["site", "Heritage sites"]];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Wishlist & Destination Planner: saved places grouped by district
export default function Wishlist() {
  const { t } = useLanguage();
  const { plan, count, districtCount, loading, error, reload } = useWishlist();
  const { user } = useSession();
  const [tab, setTab] = useState("all");

  const groups = plan
    .map((d) => ({ ...d, items: d.items.filter((i) => tab === "all" || i.itemType === tab) }))
    .filter((d) => d.items.length);

  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow">{t("Trip planning")}</div>
        <h1 className="page-title mt-1">{t("My wishlist & destination planner")}</h1>
        <p className="mt-1 text-[15px] text-muted">
          {user ? `${user.name} has` : "You have"} {plural(count, "saved place")} across {plural(districtCount, "district")}.
        </p>
      </div>

      <div className="flex gap-2" role="tablist">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-[13px] font-medium ${tab === key ? "bg-brand text-white" : "border border-line text-ink-2 hover:bg-panel"}`}>
            {t(label)}
          </button>
        ))}
      </div>

      <ErrorNote error={error} onRetry={reload} />
      {loading && !count && <Loading />}

      {!loading && groups.length === 0 && (
        <div className="flex flex-col items-center rounded-[12px] border border-dashed border-line py-14 text-center">
          <Icon name="heart" size={28} className="text-faint" />
          <p className="mt-3 font-medium text-ink">{t("Nothing saved here yet")}</p>
          <p className="mt-1 text-sm text-muted">Tap the heart on any hotel or heritage site to start planning.</p>
          <Link to="/explore" className="btn-primary mt-4">{t("Explore places")}</Link>
        </div>
      )}

      {groups.map((d) => (
        <section key={d.district} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><Icon name="pin" size={18} className="text-brand" /> {d.district}</h2>
            <div className="flex items-center gap-4 text-[13px] text-muted">
              <span>{plural(d.hotels, "hotel")} · {plural(d.sites, "site")}</span>
              {d.hotels === 0
                ? <Link to={`/hotels?district=${encodeURIComponent(d.district)}`} className="font-medium text-brand hover:underline">{t("Find a hotel here")}</Link>
                : <Link to={`/hotels?district=${encodeURIComponent(d.district)}`} className="font-medium text-brand hover:underline">{t("Compare hotels here")}</Link>}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {d.items.map((i) => <PlaceCard key={`${i.itemType}:${i.itemId}`} place={i} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
