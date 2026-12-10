import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../components/Icon";
import Stars from "../../components/Stars";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { taka } from "../../lib/format";
import { useCompare } from "../../lib/CompareContext";

const HIGHLIGHT_LABELS = {
  lowestPrice: "Lowest price",
  highestGuestRating: "Top rated",
  highestVerifiedRating: "Best guest reviews",
  mostStars: "Most stars",
  closestToCenter: "Closest to centre",
  mostAmenities: "Most amenities",
};

export default function Compare() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const compare = useCompare();
  const ids = params.get("ids") || compare.items.map((h) => h._id).join(",");
  const count = ids ? ids.split(",").filter(Boolean).length : 0;
  const result = useApi(count >= 2 ? `/api/hotels/compare?ids=${encodeURIComponent(ids)}` : null);

  if (count < 2) {
    return (
      <div className="card">
        <Empty title="Pick at least 2 hotels to compare">
          <Link to="/hotels" className="btn-primary mt-4">Browse hotels</Link>
        </Empty>
      </div>
    );
  }
  if (result.loading && !result.data) return <Loading />;
  if (result.error) return <ErrorNote error={result.error} onRetry={result.reload} />;
  if (!result.data) return null;

  const { hotels, highlights, amenityMatrix, landmarkMatrix } = result.data;
  const winsFor = (slug) => Object.entries(highlights).filter(([, s]) => s === slug).map(([k]) => HIGHLIGHT_LABELS[k]);
  const best = (key, slug) => highlights[key] === slug;

  const removeHotel = (h) => {
    compare.remove(h._id);
    const rest = hotels.filter((x) => x._id !== h._id).map((x) => x._id);
    navigate(rest.length >= 2 ? `/compare?ids=${rest.join(",")}` : "/hotels");
  };

  const cols = { gridTemplateColumns: `200px repeat(${hotels.length}, minmax(0, 1fr))` };
  const Row = ({ label, children, sub }) => (
    <div className={`grid border-b border-line-soft ${sub ? "" : "bg-surface"}`} style={cols}>
      <div className={`px-5 py-3.5 text-[13px] ${sub ? "pl-8 text-muted" : "font-medium text-ink-2"}`}>{label}</div>
      {children}
    </div>
  );
  const Cell = ({ children, win }) => (
    <div className={`border-l border-line-soft px-5 py-3.5 text-sm ${win ? "bg-verified-soft font-semibold text-verified" : "text-ink"}`}>{children}</div>
  );
  const GroupTitle = ({ children }) => (
    <div className="border-b border-line bg-page px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted">{children}</div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="eyebrow">Side by side</div>
          <h1 className="page-title mt-1">Compare hotels</h1>
          <p className="mt-1 text-[15px] text-muted">Best value in each row is highlighted.</p>
        </div>
        <Link to="/hotels" className="btn-secondary"><Icon name="back" size={18} /> Back to hotels</Link>
      </div>

      <div className="card overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid border-b border-line" style={cols}>
            <div />
            {hotels.map((h) => (
              <div key={h._id} className="border-l border-line-soft p-5">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/hotels/${h.slug}`} className="text-[17px] font-semibold leading-snug text-ink hover:text-brand">{h.name}</Link>
                  <button onClick={() => removeHotel(h)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted hover:bg-page hover:text-ink" aria-label={`Remove ${h.name}`}>
                    <Icon name="x" size={14} />
                  </button>
                </div>
                <div className="mt-1 text-[13px] text-muted">{h.district}</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {winsFor(h.slug).map((w) => <span key={w} className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">{w}</span>)}
                </div>
              </div>
            ))}
          </div>

          <GroupTitle>Price & rating</GroupTitle>
          <Row label="Starting price">{hotels.map((h) => <Cell key={h._id} win={best("lowestPrice", h.slug)}>{taka(h.startingPrice)} <span className="text-xs font-normal text-muted">/ night</span></Cell>)}</Row>
          <Row label="Guest rating">{hotels.map((h) => <Cell key={h._id} win={best("highestGuestRating", h.slug)}>{h.guestRating ? `${h.guestRating.toFixed(1)} / 10` : "No ratings yet"} {h.reviewCount ? <span className="text-xs font-normal text-muted">({h.reviewCount} reviews)</span> : null}</Cell>)}</Row>
          <Row label="Verified reviews">{hotels.map((h) => (
            <Cell key={h._id} win={h.verifiedReviewCount > 0 && best("highestVerifiedRating", h.slug)}>
              {h.verifiedReviewCount
                ? <Link to={`/hotels/${h.slug}/reviews`} className="hover:underline">{h.verifiedRating.toFixed(1)} / 5 <span className="text-xs font-normal text-muted">({h.verifiedReviewCount} from guests who stayed)</span></Link>
                : <span className="text-faint">None yet</span>}
            </Cell>
          ))}</Row>
          <Row label="Star rating">{hotels.map((h) => <Cell key={h._id} win={best("mostStars", h.slug)}><Stars count={h.starRating} /></Cell>)}</Row>
          <Row label="Rooms">{hotels.map((h) => (
            <Cell key={h._id}>
              {h.roomsSource === "listings" && <div className="mb-1 text-[11px] text-muted">Listed by the hotel</div>}
              <ul className="space-y-1">{h.roomTypes.map((r) => <li key={r.type} className="flex justify-between gap-2"><span>{r.type} <span className="text-xs text-muted">· {r.capacity} guests</span></span><span className="font-medium">{taka(r.pricePerNight)}</span></li>)}</ul>
            </Cell>
          ))}</Row>

          <GroupTitle>Location</GroupTitle>
          <Row label="From city centre">{hotels.map((h) => <Cell key={h._id} win={best("closestToCenter", h.slug)}>{h.distanceFromCenterKm} km</Cell>)}</Row>
          {Object.entries(landmarkMatrix).map(([name, byHotel]) => {
            const values = Object.values(byHotel).filter((v) => v !== null);
            const min = values.length > 1 ? Math.min(...values) : null;
            return (
              <Row key={name} label={name} sub>
                {hotels.map((h) => <Cell key={h._id} win={byHotel[h.slug] !== null && byHotel[h.slug] === min}>{byHotel[h.slug] === null ? <span className="text-faint">—</span> : `${byHotel[h.slug]} km`}</Cell>)}
              </Row>
            );
          })}
          <Row label="Check-in / out">{hotels.map((h) => <Cell key={h._id}>{h.checkInTime} / {h.checkOutTime}</Cell>)}</Row>

          <GroupTitle>Amenities</GroupTitle>
          <Row label="Total">{hotels.map((h) => <Cell key={h._id} win={best("mostAmenities", h.slug)}>{h.amenityCount} amenities</Cell>)}</Row>
          {Object.entries(amenityMatrix).map(([name, byHotel]) => (
            <Row key={name} label={name} sub>
              {hotels.map((h) => (
                <Cell key={h._id}>
                  {byHotel[h.slug]
                    ? <span className="inline-flex items-center gap-1.5 text-verified"><Icon name="check" size={16} /> Yes</span>
                    : <span className="text-faint">—</span>}
                </Cell>
              ))}
            </Row>
          ))}
        </div>
      </div>
    </div>
  );
}
