import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Dialog from "../../components/Dialog";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api, qs } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { formatDate } from "../../lib/format";

const PER_PAGE = 4;

function StarRow({ value, size = "text-base" }) {
  return (
    <span className={`${size} tracking-[2px]`} aria-label={`${value} out of 5`}>
      <span className="text-pending">{"★".repeat(value)}</span><span className="text-line">{"★".repeat(5 - value)}</span>
    </span>
  );
}

// Verified Guest Reviews: rating summary, reviews from guests who stayed, and the review form for an eligible stay
export default function Reviews() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page") || 1);
  const bookingRef = params.get("booking");
  const { userId } = useSession();

  const summary = useApi(`/api/hotels/${slug}/rating-summary`);
  const list = useApi(`/api/hotels/${slug}/reviews${qs({ page, limit: PER_PAGE })}`);
  const eligibility = useApi(bookingRef ? `/api/bookings/${bookingRef}/review-eligibility?u=${encodeURIComponent(userId)}` : null);
  const [open, setOpen] = useState(false);
  const [thanks, setThanks] = useState(false);

  const setPage = (p) => setParams({ ...Object.fromEntries(params), page: String(p) });
  const afterReview = () => {
    setOpen(false);
    setThanks(true);
    summary.reload();
    eligibility.reload();
    setParams(bookingRef ? { booking: bookingRef } : {});
    list.reload();
  };

  if (summary.loading && !summary.data) return <Loading />;
  if (summary.error) return <ErrorNote error={summary.error} onRetry={summary.reload} />;
  const s = summary.data;
  const max = Math.max(1, ...Object.values(s.distribution));
  const elig = eligibility.data;

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-sm text-muted">
        <Link to="/hotels" className="hover:text-ink">Hotels</Link><span>›</span>
        <Link to={`/hotels/${s.hotel.slug}`} className="hover:text-ink">{s.hotel.name}</Link><span>›</span><span className="font-medium text-ink">Reviews</span>
      </nav>
      <div>
        <div className="eyebrow">Verified guest reviews</div>
        <h1 className="page-title mt-1">{s.hotel.name}</h1>
        <p className="mt-1 text-[15px] text-muted">Only guests who completed a stay can leave a review.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <aside className="card p-7">
          <div className="text-center">
            <div className="text-[48px] font-semibold leading-none text-ink">{s.totalReviews ? s.averageRating.toFixed(1) : "–"}</div>
            {s.totalReviews > 0 && <div className="mt-2"><StarRow value={Math.round(s.averageRating)} size="text-lg" /></div>}
            <div className="mt-1 text-[13px] text-muted">{s.totalReviews} verified review{s.totalReviews === 1 ? "" : "s"}</div>
          </div>
          <div className="mt-6 space-y-2.5">
            {[5, 4, 3, 2, 1].map((star) => (
              <div key={star} className="flex items-center gap-3 text-xs text-muted">
                <span className="w-7">{star} ★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-line-soft">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(s.distribution[star] / max) * 100}%` }} />
                </div>
                <span className="w-5 text-right">{s.distribution[star]}</span>
              </div>
            ))}
          </div>

          {bookingRef && (
            <div className="mt-7 border-t border-line pt-6 text-center">
              {eligibility.loading && !elig && <div className="text-sm text-muted">Checking your stay…</div>}
              <ErrorNote error={eligibility.error} />
              {elig && (
                <>
                  {elig.eligible && <button className="btn-primary h-11 w-full" onClick={() => setOpen(true)}>Write a review</button>}
                  <div className="mt-2 text-xs text-muted">{elig.booking.roomType} · {formatDate(elig.booking.checkInDate)} – {formatDate(elig.booking.checkOutDate)}</div>
                  <div className={`mt-1 text-xs ${elig.eligible ? "text-brand" : "text-muted"}`}>{elig.reason}</div>
                </>
              )}
            </div>
          )}
          {!bookingRef && <p className="mt-7 border-t border-line pt-6 text-center text-xs text-muted">Stayed here? Review it from <Link to="/trips" className="font-semibold text-brand">My trips</Link>.</p>}
        </aside>

        <section>
          {thanks && <div className="mb-4 rounded-[8px] border border-brand/20 bg-brand-soft px-5 py-3 text-sm font-medium text-brand" role="status">Thank you for your review!</div>}
          {list.loading && !list.data && <Loading />}
          <ErrorNote error={list.error} onRetry={list.reload} />
          {list.data && (list.data.reviews.length ? (
            <div className="space-y-4">
              {list.data.reviews.map((r) => (
                <article key={r._id} className="card p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-ink">{r.guestName}</div>
                      <div className="mt-0.5 text-xs text-muted">Stayed in a {r.roomType} room · {formatDate(r.stayedOn, { month: "long", year: "numeric" })}</div>
                    </div>
                    <div className="text-xs text-muted">{formatDate(r.createdAt)}</div>
                  </div>
                  <div className="mt-2"><StarRow value={r.rating} /></div>
                  <p className="mt-2 text-sm leading-6 text-ink-2">{r.comment}</p>
                </article>
              ))}
              {list.data.pagination.pages > 1 && (
                <div className="flex items-center gap-2">
                  {Array.from({ length: list.data.pagination.pages }, (_, i) => i + 1).map((p) => (
                    <button key={p} onClick={() => setPage(p)} aria-current={p === page ? "page" : undefined}
                      className={`h-9 w-9 rounded-[6px] text-sm font-semibold ${p === page ? "bg-brand text-white" : "border border-line bg-surface text-ink-2 hover:bg-panel"}`}>{p}</button>
                  ))}
                </div>
              )}
            </div>
          ) : <div className="card"><Empty title="No reviews yet">Reviews from verified guests will appear here.</Empty></div>)}
        </section>
      </div>

      <ReviewDialog open={open} onClose={() => setOpen(false)} booking={elig?.booking} onDone={afterReview} />
    </div>
  );
}

function ReviewDialog({ open, onClose, booking, onDone }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setError(new Error("Choose a rating from 1 to 5 stars"));
    setBusy(true);
    setError(null);
    try {
      await api("/api/reviews", { method: "POST", body: { bookingId: booking._id, rating, comment } });
      setRating(0);
      setComment("");
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} labelledBy="review-title">
      <form onSubmit={submit}>
        <h2 id="review-title" className="text-lg font-semibold text-ink">Review your stay</h2>
        {booking && <p className="mt-1 text-[13px] text-muted">{booking.hotel.name} · {booking.roomType} · {formatDate(booking.checkInDate)}</p>}
        <div className="mt-5 flex gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}
              className={`text-[32px] leading-none ${(hover || rating) >= n ? "text-pending" : "text-line"}`}>★</button>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="text-xs text-muted">Your review</span>
          <textarea className="input mt-1 h-28! resize-none py-2" maxLength={1000} required value={comment}
            onChange={(e) => setComment(e.target.value)} placeholder="What did you like? What could be better?" />
          <span className="mt-1 block text-right text-[11px] text-faint">{comment.length}/1000</span>
        </label>
        <ErrorNote error={error} className="mt-2" />
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" className="btn-secondary h-10 px-5" onClick={onClose}>Cancel</button>
          <button className="btn-primary h-10 px-5" disabled={busy}>{busy ? "Submitting…" : "Submit review"}</button>
        </div>
      </form>
    </Dialog>
  );
}
