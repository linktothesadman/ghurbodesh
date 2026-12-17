import { useState } from "react";
import Dialog from "../../components/Dialog";
import Icon from "../../components/Icon";
import StatusBadge from "../../components/StatusBadge";
import { ErrorNote, Loading } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api, qs } from "../../lib/api";
import { formatDate, formatTime, taka } from "../../lib/format";
import { allowed, Notice, PageHead, useDesk } from "./deskShared";

// Front Desk Supervisor: find a booking and cancel it, resend its check-in code or move the guest to another room
export default function Bookings() {
  const desk = useDesk();
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null); // { kind: "cancel" | "move", booking }

  const search = async (e) => {
    e?.preventDefault();
    const value = q.trim();
    if (!value) return;
    const key = /^\d{6}$/.test(value) ? "code" : /^01\d{9}$/.test(value) ? "phone" : "ref";
    setBusy(true); setError(null); setResults(null);
    try {
      setResults((await api(`/api/frontdesk/bookings/search${qs({ [key]: value })}`)).bookings);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const done = (message, booking) => {
    setDialog(null);
    setNotice({ text: message });
    if (booking) setResults((list) => list.map((b) => (b._id === booking._id ? { ...b, ...booking } : b)));
  };
  const resend = async (b) => {
    try {
      done((await api(`/api/desk/bookings/${b.bookingRef}/resend-code`, { method: "POST" })).message);
    } catch (err) {
      setNotice({ text: err.message, error: true });
    }
  };

  return (
    <div className="space-y-6">
      <PageHead eyebrow="Front desk supervisor" title="Booking tools">
        Find a booking by its reference, check-in code or the guest's phone number to cancel it, email the guest a new check-in code, or move a staying guest to another room.
      </PageHead>
      <form className="flex max-w-[560px] gap-2" onSubmit={search}>
        <input className="input flex-1" placeholder="GD-7Q2K9A, 482917 or 01XXXXXXXXX" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Booking reference, code or phone" />
        <button className="btn-primary" disabled={busy}><Icon name="search" size={16} /> {busy ? "Searching…" : "Search"}</button>
      </form>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <ErrorNote error={error} />
      {results?.map((b) => (
        <div key={b._id} className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-sm text-muted">{b.bookingRef} · {b.source === "walk-in" ? "Walk-in" : "Online"}</div>
              <div className="mt-1 text-lg font-semibold text-ink">{b.guestName}</div>
              <div className="text-sm text-ink-2">{b.hotel?.name} · {b.roomType}{b.room?.roomNumber ? ` · room ${b.room.roomNumber}` : ""}</div>
              <div className="text-sm text-muted">{formatDate(b.checkInDate)} – {formatDate(b.checkOutDate)} · {b.phone}</div>
              {b.cancelReason && <div className="mt-1 text-sm text-rejected">Cancelled by {b.cancelledBy?.name || "staff"}: {b.cancelReason}</div>}
              {b.checkedInAt && <div className="mt-1 text-xs text-muted">Checked in {formatDate(b.checkedInAt)}, {formatTime(b.checkedInAt)}{b.checkedInBy?.name ? ` by ${b.checkedInBy.name}` : ""}</div>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={b.status} />
              {allowed(desk, "payment_status") && <StatusBadge status={b.paymentStatus} />}
              {allowed(desk, "payment_status") && <span className="text-sm font-semibold text-ink">{taka(b.amountDue ?? b.totalAmount)}</span>}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            {allowed(desk, "resend_code") && b.status === "confirmed" && b.source === "online" && b.paymentStatus === "paid" && (
              <button className="btn-secondary h-9 px-3" onClick={() => resend(b)}><Icon name="mail" size={15} /> Email a new check-in code</button>
            )}
            {allowed(desk, "move_room") && b.status === "checked_in" && (
              <button className="btn-secondary h-9 px-3" onClick={() => setDialog({ kind: "move", booking: b })}><Icon name="bed" size={15} /> Move to another room</button>
            )}
            {allowed(desk, "cancel") && b.status === "confirmed" && (
              <button className="btn-danger-outline h-9 px-3" onClick={() => setDialog({ kind: "cancel", booking: b })}>Cancel booking</button>
            )}
            {b.status !== "confirmed" && b.status !== "checked_in" && <span className="text-sm text-muted">Nothing to do: this booking is {b.status.replace("_", " ")}.</span>}
          </div>
        </div>
      ))}
      {dialog?.kind === "cancel" && <CancelDialog booking={dialog.booking} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === "move" && <MoveDialog booking={dialog.booking} onClose={() => setDialog(null)} onDone={done} />}
    </div>
  );
}

function CancelDialog({ booking, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await api(`/api/desk/bookings/${booking.bookingRef}/cancel`, { method: "POST", body: { reason } });
      onDone(res.message, res.booking);
    } catch (err) {
      setError(err); setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} labelledBy="cancel-title">
      <form onSubmit={save}>
        <h2 id="cancel-title" className="text-xl font-semibold text-ink">Cancel {booking.bookingRef}?</h2>
        <p className="mt-1 text-sm text-muted">{booking.guestName}'s check-in code stops working and the guest gets an email.
          {booking.paymentStatus === "paid" && (booking.source === "online" && !booking.paidAtDesk
            ? " The refund follows the hotel's cancellation policy and goes back to the guest's online payment."
            : " It was paid at the desk: Accounts pays the guest back.")}</p>
        <label className="mt-4 block text-xs text-muted">Reason
          <textarea className="input mt-1 h-24 py-2" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Guest called to cancel" />
        </label>
        <ErrorNote error={error} className="mt-3" />
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Keep booking</button>
          <button className="btn-danger" disabled={busy}>{busy ? "Cancelling…" : "Cancel booking"}</button>
        </div>
      </form>
    </Dialog>
  );
}

function MoveDialog({ booking, onClose, onDone }) {
  const kind = booking.inventoryType || booking.roomType;
  const rooms = useApi(`/api/frontdesk/hotels/${booking.hotel?.slug}/rooms${qs({ type: kind, status: "available" })}`);
  const [room, setRoom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await api(`/api/desk/bookings/${booking.bookingRef}/move-room`, { method: "POST", body: { roomNumber: room } });
      onDone(res.message, res.booking);
    } catch (err) {
      setError(err); setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} labelledBy="move-title">
      <form onSubmit={save}>
        <h2 id="move-title" className="text-xl font-semibold text-ink">Move {booking.guestName}</h2>
        <p className="mt-1 text-sm text-muted">Now in room {booking.room?.roomNumber || "—"}. The old room goes to housekeeping for cleaning.</p>
        {rooms.loading && <Loading />}
        <ErrorNote error={rooms.error} />
        {rooms.data && (
          <label className="mt-4 block text-xs text-muted">Free {kind} room
            <select className="input mt-1" required value={room} onChange={(e) => setRoom(e.target.value)}>
              <option value="">Pick a room</option>
              {rooms.data.rooms.map((r) => <option key={r._id} value={r.roomNumber}>Room {r.roomNumber}{r.floor != null ? ` · floor ${r.floor}` : ""}</option>)}
            </select>
            {!rooms.data.rooms.length && <span className="mt-1 block text-rejected">No free {kind} rooms right now.</span>}
          </label>
        )}
        <ErrorNote error={error} className="mt-3" />
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || !room}>{busy ? "Moving…" : "Move guest"}</button>
        </div>
      </form>
    </Dialog>
  );
}
