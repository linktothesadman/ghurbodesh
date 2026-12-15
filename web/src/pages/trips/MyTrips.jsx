import { useState } from "react";
import { Link } from "react-router-dom";
import Dialog from "../../components/Dialog";
import Icon from "../../components/Icon";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { formatDate, taka } from "../../lib/format";

// The traveller's bookings and what to do next: pay, show the code at the front desk, read the receipt, review the stay
export default function MyTrips() {
  const { userId, cart } = useSession();
  // ?u= only makes the list reload when the demo user is switched
  const { data, error, loading, reload } = useApi(`/api/bookings/mine?u=${userId}`);
  const [notice, setNotice] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [sending, setSending] = useState(null); // booking whose new check-in code is being emailed
  // Emailing through Gmail takes a few seconds: show it, and ignore more clicks so an older code isn't replaced twice
  const sendCode = (b) => {
    if (sending) return;
    setSending(b.bookingRef); setNotice(null);
    api(`/api/bookings/${b.bookingRef}/resend-code`, { method: "POST" })
      .then((r) => setNotice({ text: r.message, inbox: true }), (err) => setNotice({ text: err.message, error: true }))
      .finally(() => setSending(null));
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow">Your bookings</div>
        <h1 className="page-title mt-1">My trips</h1>
        <p className="mt-1 text-[15px] text-muted">Book a stay from any <Link to="/hotels" className="text-brand hover:underline">hotel page</Link>. Your check-in code is emailed to you; pay online or at the hotel, and review the stay after you check out.</p>
      </div>

      {notice && (
        <div className={`flex items-center gap-2 rounded-[8px] border px-4 py-3 text-sm ${notice.error ? "border-rejected/20 bg-rejected-soft text-rejected" : "border-verified/20 bg-verified-soft text-verified"}`} role="status">
          <Icon name={notice.error ? "x" : "check"} size={16} /> <span className="flex-1">{notice.text}</span>
          {!notice.error && notice.inbox && <Link to="/inbox" className="font-semibold underline">Open inbox</Link>}
        </div>
      )}

      {cart.itemCount > 0 && (
        <div className="flex items-center gap-3 rounded-[8px] border border-line bg-panel px-5 py-3 text-sm text-ink-2">
          <Icon name="bag" size={18} className="text-brand" />
          <span className="flex-1">You have {cart.itemCount} souvenir{cart.itemCount > 1 ? "s" : ""} ({taka(cart.subtotal)}) in your bag. You can add them to an unpaid trip when you pay.</span>
          <Link to="/souvenirs" className="font-semibold text-brand">View bag</Link>
        </div>
      )}

      {loading && !data && <Loading />}
      <ErrorNote error={error} onRetry={reload} />
      {data && (data.bookings.length ? (
        <div className="space-y-4">
          {data.bookings.map((b) => <TripCard key={b._id} b={b} onCancel={() => setCancelling(b)}
            sending={sending === b.bookingRef} onResend={() => sendCode(b)} />)}
        </div>
      ) : <Empty title="No trips yet">Pick a hotel and book a room: your bookings show up here.</Empty>)}

      {cancelling && <CancelDialog b={cancelling} onClose={() => setCancelling(null)}
        onDone={(message) => { setCancelling(null); setNotice({ text: message }); reload(); }} />}
    </div>
  );
}

function CancelDialog({ b, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const cancel = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api(`/api/bookings/${b.bookingRef}/cancel`, { method: "POST" });
      onDone(res.message);
    } catch (err) {
      setError(err); setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} labelledBy="cancel-title">
      <h2 id="cancel-title" className="text-xl font-semibold text-ink">Cancel this booking?</h2>
      <p className="mt-2 text-sm text-ink-2">{b.roomType} at {b.hotel?.name}, {formatDate(b.checkInDate)} – {formatDate(b.checkOutDate)} ({b.bookingRef}). Its check-in code will stop working.</p>
      <ErrorNote error={error} className="mt-3" />
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn-secondary" data-autofocus onClick={onClose}>Keep booking</button>
        <button className="btn-danger" disabled={busy} onClick={cancel}>{busy ? "Cancelling…" : "Cancel booking"}</button>
      </div>
    </Dialog>
  );
}

function TripCard({ b, onCancel, onResend, sending }) {
  const upcoming = b.status === "confirmed";
  return (
    <article className="card flex flex-col gap-5 p-6 md:flex-row md:items-center">
      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-[8px] bg-brand-soft text-brand">
        <Icon name="hotel" size={28} strokeWidth={1.4} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[17px] font-semibold text-ink"><Link to={`/hotels/${b.hotel?.slug}`} className="hover:text-brand">{b.hotel?.name}</Link></h2>
          <StatusBadge status={b.status} />
          <StatusBadge status={b.paymentStatus} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span>{b.roomType}{b.room ? ` · Room ${b.room.roomNumber}` : ""}</span>
          <span className="inline-flex items-center gap-1"><Icon name="calendar" size={14} />{formatDate(b.checkInDate)} – {formatDate(b.checkOutDate)}</span>
          <span>{b.nights} night{b.nights > 1 ? "s" : ""} · {b.guests} guest{b.guests > 1 ? "s" : ""}</span>
          <span>Booking {b.bookingRef}</span>
        </div>
        {b.review && (
          <div className="mt-2 text-[13px] text-ink-2">Your review: <span className="text-pending">{"★".repeat(b.review.rating)}</span><span className="text-faint">{"★".repeat(5 - b.review.rating)}</span></div>
        )}
      </div>

      <div className="text-right">
        <div className="text-xs text-muted">{b.paymentStatus === "paid" ? "Paid" : "Amount due"}</div>
        <div className="text-[18px] font-semibold text-ink">{taka(b.amountDue)}</div>
        {upcoming && (
          <div className="mt-1 text-xs text-muted">
            {b.paymentStatus === "paid" ? (
              <>Check-in code (OTP) is in your email, valid for 10 minutes.
                <button className="ml-2 font-semibold text-brand hover:underline disabled:cursor-wait disabled:text-muted disabled:no-underline" onClick={onResend} disabled={sending}>
                  {sending ? "Sending…" : "Send a new code"}
                </button></>
            ) : "Pay to receive your check-in code (OTP)."}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 md:w-40">
        {b.canPay && <Link to={`/trips/${b.bookingRef}/pay`} className="btn-primary h-10">Pay now</Link>}
        {b.transactionId && <Link to={`/receipts/${b.transactionId}`} className="btn-secondary h-10">Receipt</Link>}
        {b.canReview && <Link to={`/hotels/${b.hotel.slug}/reviews?booking=${b.bookingRef}`} className="btn-primary h-10">Write a review</Link>}
        {b.review && <Link to={`/hotels/${b.hotel.slug}/reviews`} className="btn-secondary h-10">See reviews</Link>}
        {b.status === "checked_in" && <span className="text-center text-xs text-muted">You can review after you check out</span>}
        {b.canCancel && <button className="btn-danger-outline h-10" onClick={onCancel}>Cancel</button>}
      </div>
    </article>
  );
}
