import { useLanguage } from "../../lib/LanguageContext";
import { useEffect, useState } from "react";
import CodeInput from "../../components/CodeInput";
import StatusBadge from "../../components/StatusBadge";
import Icon from "../../components/Icon";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api, qs } from "../../lib/api";
import { formatDate, formatLongDate, formatTime, taka, todayISO } from "../../lib/format";

const ID_TYPES = ["NID", "Passport", "Birth Certificate", "Driving License"];
const HOTEL_KEY = "ghurbodesh.frontdesk.hotel";

function Detail({ label, children }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-medium text-ink">{children ?? "—"}</div>
    </div>
  );
}

function nights(b) {
  return Math.max(1, Math.round((new Date(b.checkOutDate) - new Date(b.checkInDate)) / 86400000));
}

export default function CheckIn() {
  const { t } = useLanguage();
  // Only the hotels this account works at (front-desk staff: the ones their hotel manager assigned)
  const hotels = useApi("/api/frontdesk/hotels");
  const [hotel, setHotel] = useState(() => localStorage.getItem(HOTEL_KEY) || "");
  useEffect(() => {
    if (!hotels.data) return;
    const allowed = hotels.data.hotels || [];
    if (!allowed.some((h) => h.slug === hotel)) setHotel(allowed[0]?.slug || "");
  }, [hotel, hotels.data]);
  useEffect(() => { if (hotel) localStorage.setItem(HOTEL_KEY, hotel); }, [hotel]);

  const authorizedHotel = hotels.data?.hotels?.some(h => h.slug === hotel);
  const arrivals = useApi(hotel && authorizedHotel ? `/api/frontdesk/hotels/${hotel}/arrivals${qs({ date: todayISO() })}` : null);

  const [code, setCode] = useState("");
  const [booking, setBooking] = useState(null);
  const [lookupError, setLookupError] = useState(null);
  const [looking, setLooking] = useState(false);

  const [form, setForm] = useState({ idType: "NID", idNumber: "", roomNumber: "" });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [done, setDone] = useState(null);

  const rooms = useApi(booking?.status === "confirmed" && booking.hotel?.slug
    ? `/api/frontdesk/hotels/${booking.hotel.slug}/rooms${qs({ type: booking.inventoryType || booking.roomType, status: "available" })}` : null);

  const reset = () => {
    setCode(""); setBooking(null); setLookupError(null); setActionError(null); setDone(null);
    setForm({ idType: "NID", idNumber: "", roomNumber: "" });
  };

  const lookup = async (value = code) => {
    if (value.length !== 6) return;
    setLooking(true); setLookupError(null); setBooking(null); setDone(null); setActionError(null);
    try {
      const res = await api(`/api/checkin/${value}`);
      setBooking(res.booking);
      setForm({ idType: res.booking.idDocument?.idType || "NID", idNumber: "", roomNumber: "" });
    } catch (err) {
      setLookupError(err);
    } finally {
      setLooking(false);
    }
  };

  const submit = async (action) => {
    setBusy(true); setActionError(null);
    try {
      const body = action === "checkin"
        ? { code, roomNumber: form.roomNumber || undefined, ...(form.idNumber.trim() ? { idType: form.idType, idNumber: form.idNumber.trim() } : {}) }
        : { code };
      const res = await api(action === "checkin" ? "/api/checkin" : "/api/checkin/checkout", { method: "POST", body });
      setBooking(res.booking);
      setDone(res.message);
      arrivals.reload();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(false);
    }
  };

  const otherHotel = booking && hotel && booking.hotel?.slug !== hotel;
  const today = todayISO();
  const arrivalDay = booking && new Date(booking.checkInDate).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  const tooEarly = booking?.status === "confirmed" && arrivalDay > today;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-6">
        <div>
          <div className="eyebrow">{t("Front desk")}</div>
          <h2 className="page-title mt-1">{t("Guest check-in")}</h2>
          <p className="mt-1 text-[15px] text-muted">Enter the guest’s 6-digit check-in code (OTP) to verify their booking.</p>
        </div>
        <label className="w-[300px]">
          <span className="text-xs text-muted">{t("Hotel")}</span>
          <select className="input mt-1" value={hotel} disabled={looking || busy || !hotels.data?.hotels?.length} onChange={(e) => { setHotel(e.target.value); reset(); }}>
            {!hotels.data && <option value="">Loading hotels…</option>}
            {hotels.data && !hotels.data.hotels.length && <option value="">No assigned property</option>}
            {hotels.data?.hotels.map((h) => <option key={h._id} value={h.slug}>{h.name}</option>)}
          </select>
        </label>
      </div>
      <ErrorNote error={hotels.error} onRetry={hotels.reload} />
      {hotels.data && !hotels.data.hotels.length && (
        <div className="rounded-[8px] border border-line bg-panel px-5 py-4 text-sm text-ink-2">
          No hotel is assigned to your account yet. Ask your hotel manager to add you to their hotel.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="card p-7">
            <h3 className="text-lg font-semibold text-ink">{t("Confirmation code")}</h3>
            <p className="mt-0.5 text-sm text-muted">Online guests get this code by email after paying. It is valid for 10 minutes; they can send a new one from My trips.</p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <CodeInput value={code} onChange={(v) => { setCode(v); setBooking(null); setLookupError(null); setDone(null); setActionError(null); }} onComplete={() => {}} disabled={looking || busy} />
              <button className="btn-primary h-16 px-6" onClick={() => lookup()} disabled={code.length !== 6 || looking || busy || !authorizedHotel}>
                {looking ? "Checking…" : "Verify"}
              </button>
              {(booking || code) && <button className="btn-secondary h-16" onClick={reset}>{t("Clear")}</button>}
            </div>
            <ErrorNote error={lookupError} className="mt-5" />
          </section>

          {booking && (
            <section className="card overflow-hidden">
              <div className="flex items-start justify-between gap-4 border-b border-line px-7 py-6">
                <div>
                  <div className="text-xs text-muted">{booking.bookingRef} · code {booking.confirmationCode}</div>
                  <div className="mt-1 text-2xl font-bold text-ink">{booking.guestName}</div>
                  <div className="mt-0.5 text-sm text-ink-2">{booking.hotel?.name} · {booking.phone}</div>
                </div>
                {booking.status === "confirmed" ? (
                  <span className="inline-flex items-center gap-2 rounded-md bg-verified-soft px-4 py-2 text-sm font-semibold text-verified">
                    <Icon name="check" size={16} /> Confirmed
                  </span>
                ) : (
                  <StatusBadge status={booking.status} className="h-[30px] min-w-[118px] text-[13px]" />
                )}
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-5 px-7 py-6 md:grid-cols-4">
                <Detail label="Room type">{booking.roomType}</Detail>
                <Detail label="Guests">{booking.guests}</Detail>
                <Detail label="Check-in">{formatDate(booking.checkInDate)}</Detail>
                <Detail label="Check-out">{formatDate(booking.checkOutDate)} ({nights(booking)} night{nights(booking) > 1 ? "s" : ""})</Detail>
                <Detail label="Bill">
                  {taka(booking.amountDue ?? booking.totalAmount)}{" "}
                  <span className={`ml-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold ${booking.paymentStatus === "paid" ? "bg-verified-soft text-verified" : "bg-pending-soft text-pending"}`}>
                    {booking.paymentStatus === "paid" ? "Paid online" : "Collect at desk"}
                  </span>
                </Detail>
                <Detail label="Room">{booking.room?.roomNumber ? `Room ${booking.room.roomNumber}` : "Not assigned"}</Detail>
                <Detail label="Checked in at">{booking.checkedInAt ? `${formatDate(booking.checkedInAt)}, ${formatTime(booking.checkedInAt)}${booking.checkedInBy?.name ? ` by ${booking.checkedInBy.name}` : ""}` : "—"}</Detail>
                <Detail label="ID verified">{booking.idDocument?.verified ? `${booking.idDocument.idType} ${booking.idDocument.idNumber}` : "Not yet"}</Detail>
              </div>

              {booking.souvenirs?.length > 0 && (
                <div className="mx-7 mb-5 flex items-start gap-3 rounded-[10px] border border-line bg-panel px-4 py-3 text-sm text-ink-2">
                  <Icon name="bag" size={18} className="mt-0.5 shrink-0 text-brand" />
                  <div>
                    <div className="font-semibold text-ink">Souvenirs to hand over</div>
                    {booking.souvenirs.map((s) => `${s.name} × ${s.quantity}`).join(", ")} · ordered and paid with this booking
                  </div>
                </div>
              )}
              {otherHotel && (
                <div className="mx-7 mb-5 rounded-[10px] border border-pending/20 bg-pending-soft px-4 py-3 text-sm text-pending">
                  This booking is for {booking.hotel?.name}, not the hotel selected above.
                </div>
              )}
              {done && (
                <div className="mx-7 mb-5 flex items-center gap-2 rounded-[10px] border border-verified/20 bg-verified-soft px-4 py-3 text-sm font-medium text-verified" role="status">
                  <Icon name="check" size={18} /> {done}
                </div>
              )}
              <ErrorNote error={actionError} className="mx-7 mb-5" />

              {booking.status === "confirmed" && (
                <div className="border-t border-line bg-page/50 px-7 py-6">
                  {tooEarly ? (
                    <p className="text-sm text-pending">This guest arrives on {formatLongDate(booking.checkInDate)}. Check-in opens on that day.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <label>
                          <span className="text-xs text-muted">{t("ID type")}</span>
                          <select className="input mt-1" value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })}>
                            {ID_TYPES.map((t) => <option key={t}>{t}</option>)}
                          </select>
                        </label>
                        <label>
                          <span className="text-xs text-muted">{t("ID number")}</span>
                          <input className="input mt-1" value={form.idNumber} placeholder="e.g. 1990123456789"
                            onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
                        </label>
                        <label>
                          <span className="text-xs text-muted">Assign room ({booking.roomType})</span>
                          <select className="input mt-1" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}>
                            <option value="">Assign later</option>
                            {rooms.data?.rooms.map((r) => <option key={r._id} value={r.roomNumber}>Room {r.roomNumber} · floor {r.floor}</option>)}
                          </select>
                          {rooms.data && !rooms.data.rooms.length && <span className="mt-1 block text-xs text-pending">No {booking.roomType} rooms are free right now.</span>}
                        </label>
                      </div>
                      <div className="mt-5 flex justify-end">
                        <button className="btn-primary px-6" disabled={busy} onClick={() => submit("checkin")}>
                          <Icon name="checkin" size={18} /> {busy ? "Checking in…" : "Check in guest"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {booking.status === "checked_in" && (
                <div className="flex items-center justify-between border-t border-line bg-page/50 px-7 py-5">
                  <span className="text-sm text-ink-2">Guest is staying{booking.room?.roomNumber ? ` in room ${booking.room.roomNumber}` : ""}.</span>
                  <button className="btn-secondary" disabled={busy} onClick={() => submit("checkout")}>{busy ? "Checking out…" : "Check out"}</button>
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="card self-start overflow-hidden">
          <div className="border-b border-line px-6 py-5">
            <h3 className="text-lg font-semibold text-ink">{t("Today’s arrivals")}</h3>
            <p className="text-xs text-muted">{formatLongDate(new Date())}</p>
            {arrivals.data && (
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[["Expected", arrivals.data.summary.expected, "text-ink"], ["Checked in", arrivals.data.summary.checkedIn, "text-verified"], ["Waiting", arrivals.data.summary.pending, "text-pending"]].map(([l, n, c]) => (
                  <div key={l} className="rounded-[10px] bg-page py-2.5">
                    <div className={`text-xl font-bold ${c}`}>{n}</div>
                    <div className="text-[11px] text-muted">{l}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {arrivals.loading && !arrivals.data && <Loading />}
          <ErrorNote error={arrivals.error} onRetry={arrivals.reload} className="m-4" />
          {arrivals.data && (arrivals.data.arrivals.length ? (
            <ul className="divide-y divide-line-soft">
              {arrivals.data.arrivals.map((a) => (
                <li key={a._id} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">{a.guestName}</div>
                    <div className="text-xs text-muted">{a.roomType} · {a.guests} guest{a.guests > 1 ? "s" : ""}{a.room?.roomNumber ? ` · Room ${a.room.roomNumber}` : ""}</div>
                  </div>
                  <StatusBadge status={a.status} className="min-w-0" />
                </li>
              ))}
            </ul>
          ) : <Empty title="No arrivals today" />)}
        </aside>
      </div>
    </div>
  );
}
