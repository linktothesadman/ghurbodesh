import { Link, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import Stars from "../../components/Stars";
import SafeImage from "../../components/SafeImage";
import HeartButton from "../../components/HeartButton";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { taka, formatDate } from "../../lib/format";
import { MAX_COMPARE, useCompare } from "../../lib/CompareContext";

// One hotel as travellers see it: the rooms its manager published, verified guest reviews,
// amenities and nearby landmarks, with a shortcut to compare it
export default function HotelPage() {
  const { slug } = useParams();
  const { data, error, loading, reload } = useApi(`/api/hotels/${slug}`);
  const compare = useCompare();
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  const { hotel: h, rooms, roomsSource, startingPrice, latestReviews } = data;
  const picked = compare.has(h._id);

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-2 text-sm text-muted">
        <Link to="/hotels" className="hover:text-ink">Hotels</Link><span>›</span><span className="font-medium text-ink">{h.name}</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow">{h.isVerified ? "Verified by the Tourism Board" : "Awaiting verification"}</div>
          <h1 className="page-title mt-1">{h.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-muted">
            <Stars count={h.starRating} /><span>·</span><Icon name="pin" size={15} />{h.address}, {h.district}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-muted">From</div>
            <div className="text-[22px] font-semibold text-ink">{taka(startingPrice)}<span className="text-sm font-normal text-muted"> / night</span></div>
          </div>
          {h.approvalStatus === "approved" && <HeartButton type="hotel" id={h._id} name={h.name} className="h-11 w-11" />}
          <button className={picked ? "btn-primary h-11 px-5" : "btn-secondary h-11 px-5"} aria-pressed={picked}
            disabled={!picked && compare.isFull} title={!picked && compare.isFull ? `You can compare up to ${MAX_COMPARE} hotels` : undefined}
            onClick={() => compare.toggle(h)}>
            <Icon name={picked ? "check" : "plus"} size={16} /> {picked ? "Added to compare" : "Compare"}
          </button>
        </div>
      </div>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-ink">Rooms</h2>
          <span className="text-xs text-muted">{roomsSource === "listings" ? "Listed and kept up to date by the hotel" : "From the hotel's registration"}</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((r) => (
            <article key={r._id || r.type} className="card overflow-hidden">
              <SafeImage src={r.imageUrl} alt={r.type} className="h-36 w-full" icon="bed" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-ink">{r.type}</div>
                    <div className="text-xs text-muted">{r.category ? `${r.category} · ` : ""}Sleeps {r.capacity}</div>
                  </div>
                  <div className="text-right"><div className="font-semibold text-ink">{taka(r.pricePerNight)}</div><div className="text-[11px] text-muted">per night</div></div>
                </div>
                {r.description && <p className="mt-2 text-xs leading-5 text-ink-2">{r.description}</p>}
                {r.amenities?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.amenities.map((a) => <span key={a} className="rounded-full bg-page px-2 py-0.5 text-[11px] text-ink-2">{a}</span>)}</div>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">Verified guest reviews</h2>
            <Link to={`/hotels/${h.slug}/reviews`} className="text-sm font-semibold text-brand hover:underline">See all reviews</Link>
          </div>
          <div className="mt-1 text-sm text-muted">
            {h.verifiedReviewCount
              ? <><span className="text-pending">★</span> <span className="font-semibold text-ink">{h.verifiedRating.toFixed(1)}</span> / 5 from {h.verifiedReviewCount} guest{h.verifiedReviewCount > 1 ? "s" : ""} who stayed here</>
              : "No verified reviews yet. Guests can review after they check out."}
          </div>
          <div className="mt-4 space-y-4">
            {latestReviews.map((r) => (
              <div key={r._id} className="border-t border-line pt-4">
                <div className="flex justify-between text-sm"><span className="font-semibold text-ink">{r.guestName}</span><span className="text-xs text-muted">{formatDate(r.createdAt)}</span></div>
                <div className="text-sm tracking-[2px]"><span className="text-pending">{"★".repeat(r.rating)}</span><span className="text-line">{"★".repeat(5 - r.rating)}</span></div>
                <p className="mt-1 text-sm text-ink-2">{r.comment}</p>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="card p-6">
            <h2 className="text-base font-semibold text-ink">Amenities</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">{h.amenities.map((a) => <span key={a} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs text-brand">{a}</span>)}</div>
          </section>
          <section className="card p-6">
            <h2 className="text-base font-semibold text-ink">Nearby</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex justify-between"><span className="text-ink-2">City centre</span><span className="text-muted">{h.distanceFromCenterKm} km</span></li>
              {h.landmarks.map((l) => <li key={l.name} className="flex justify-between"><span className="text-ink-2">{l.name}</span><span className="text-muted">{l.distanceKm} km</span></li>)}
            </ul>
            <div className="mt-4 border-t border-line pt-4 text-xs text-muted">Check-in from {h.checkInTime} · Check-out by {h.checkOutTime}</div>
          </section>
          <Link to="/souvenirs" className="card flex items-center gap-3 p-5 hover:bg-panel">
            <Icon name="bag" size={20} className="text-brand" />
            <span className="flex-1 text-sm text-ink-2">Take home local crafts. Add them to your trip and collect them at the hotel.</span>
            <span className="text-brand">→</span>
          </Link>
        </aside>
      </div>
    </div>
  );
}
