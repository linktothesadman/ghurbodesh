import { useState } from "react";
import Dialog from "../../components/Dialog";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { formatDate, formatTime, taka } from "../../lib/format";
import { HotelPicker, Notice, PageHead, useDesk, useDeskHotel } from "./deskShared";

const METHODS = { cash: "Cash", card: "Card (POS machine)", mfs: "bKash / Nagad" };
const METHOD_NAMES = { ...METHODS, bank: "Bank transfer", card: "Card" };

// Accounts / Cashier: the hotel's payments and invoices, and taking payment at the desk
export default function Payments() {
  const desk = useDesk();
  const [hotel, setHotel] = useDeskHotel(desk.hotels);
  const payments = useApi(hotel ? `/api/desk/hotels/${hotel}/payments` : null);
  const unpaid = useApi(hotel ? `/api/desk/hotels/${hotel}/unpaid` : null);
  const [paying, setPaying] = useState(null);
  const [notice, setNotice] = useState(null);

  const paid = (message) => { setPaying(null); setNotice({ text: message }); payments.reload(); unpaid.reload(); };
  const s = payments.data?.summary;

  return (
    <div className="space-y-6">
      <PageHead eyebrow="Accounts" title="Payments" right={<HotelPicker hotels={desk.hotels} value={hotel} onChange={setHotel} />}>
        Money received for this hotel, online and at the desk, and bookings that still need to be paid.
      </PageHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {s && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Received" value={taka(s.received)} />
          <Stat label="Paid bookings" value={s.count} />
          <Stat label="Taken at the desk" value={taka(s.atDesk)} />
          <Stat label="Refunded" value={taka(s.refunded)} />
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">Waiting for payment</h2>
        {unpaid.loading && !unpaid.data && <Loading />}
        <ErrorNote error={unpaid.error} onRetry={unpaid.reload} />
        {unpaid.data && (unpaid.data.bookings.length ? (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-line bg-panel text-xs text-muted">
                <tr><th className="px-5 py-3 font-medium">Booking</th><th className="px-5 py-3 font-medium">Guest</th><th className="px-5 py-3 font-medium">Stay</th>
                  <th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Amount</th><th className="px-5 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {unpaid.data.bookings.map((b) => (
                  <tr key={b._id}>
                    <td className="px-5 py-3 font-mono text-ink">{b.bookingRef}<div className="font-sans text-xs text-muted">{b.source === "walk-in" ? "Walk-in" : "Online"}</div></td>
                    <td className="px-5 py-3 text-ink">{b.guestName}<div className="text-xs text-muted">{b.phone}</div></td>
                    <td className="px-5 py-3 text-ink-2">{formatDate(b.checkInDate)} – {formatDate(b.checkOutDate)}<div className="text-xs text-muted">{b.roomType}</div></td>
                    <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-5 py-3 font-semibold text-ink">{taka(b.amountDue ?? b.totalAmount)}</td>
                    <td className="px-5 py-3 text-right"><button className="btn-primary h-9 px-3" onClick={() => setPaying(b)}>Take payment</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="Every booking at this hotel is paid" />)}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">Payments received</h2>
        {payments.loading && !payments.data && <Loading />}
        <ErrorNote error={payments.error} onRetry={payments.reload} />
        {payments.data && (payments.data.payments.length ? (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-line bg-panel text-xs text-muted">
                <tr><th className="px-5 py-3 font-medium">Invoice</th><th className="px-5 py-3 font-medium">Booking</th><th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Taken</th><th className="px-5 py-3 font-medium">Date</th><th className="px-5 py-3 font-medium">Amount</th><th className="px-5 py-3 font-medium">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payments.data.payments.map((p) => (
                  <tr key={p.transactionId}>
                    <td className="px-5 py-3 font-mono text-ink">{p.invoiceNo || "—"}<div className="text-xs text-muted">{p.transactionId}</div></td>
                    <td className="px-5 py-3 text-ink">{p.bookingRef}<div className="text-xs text-muted">{p.guestName}</div></td>
                    <td className="px-5 py-3 text-ink-2">{METHOD_NAMES[p.method] || p.method}</td>
                    <td className="px-5 py-3 text-ink-2">{p.takenAt === "desk" ? `At the desk${p.takenBy ? ` by ${p.takenBy}` : ""}` : "Online"}</td>
                    <td className="px-5 py-3 text-ink-2">{formatDate(p.date)}<div className="text-xs text-muted">{formatTime(p.date)}</div></td>
                    <td className="px-5 py-3 font-semibold text-ink">{taka(p.amount)}</td>
                    <td className="px-5 py-3"><StatusBadge status={p.status === "success" ? "paid" : "failed_payment"} />{p.refunded > 0 && <div className="mt-1 text-[11px] text-muted">{taka(p.refunded)} refunded</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No payments at this hotel yet" />)}
      </section>

      {paying && <PayDialog booking={paying} onClose={() => setPaying(null)} onDone={paid} />}
    </div>
  );
}

function Stat({ label, value }) {
  return <div className="card px-5 py-4"><div className="text-xs text-muted">{label}</div><div className="mt-1 text-2xl font-semibold text-ink">{value}</div></div>;
}

function PayDialog({ booking, onClose, onDone }) {
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await api(`/api/desk/bookings/${booking.bookingRef}/pay`, { method: "POST", body: { method, reference } });
      onDone(res.message);
    } catch (err) {
      setError(err); setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} labelledBy="pay-title">
      <form onSubmit={save}>
        <h2 id="pay-title" className="text-xl font-semibold text-ink">Take payment for {booking.bookingRef}</h2>
        <p className="mt-1 text-sm text-muted">{booking.guestName} · {booking.roomType} · <b className="text-ink">{taka(booking.amountDue ?? booking.totalAmount)}</b></p>
        <fieldset className="mt-4 grid gap-1.5">
          <legend className="text-xs text-muted">Paid by</legend>
          {Object.entries(METHODS).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 rounded-[6px] border border-line px-3 py-2 text-sm text-ink">
              <input type="radio" name="method" checked={method === key} onChange={() => setMethod(key)} /> {label}
            </label>
          ))}
        </fieldset>
        {method !== "cash" && (
          <label className="mt-3 block text-xs text-muted">{method === "card" ? "POS slip number" : "bKash / Nagad transaction ID"}
            <input className="input mt-1" required value={reference} onChange={(e) => setReference(e.target.value)} />
          </label>
        )}
        <ErrorNote error={error} className="mt-3" />
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Record payment"}</button>
        </div>
      </form>
    </Dialog>
  );
}
