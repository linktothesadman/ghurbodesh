import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { Link } from "react-router-dom";
import Dialog from "../../components/Dialog";
import Icon from "../../components/Icon";
import SafeImage from "../../components/SafeImage";
import { ErrorNote } from "../../components/States";
import { api, qs } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useSession } from "../../lib/SessionContext";
import { addDaysISO, formatDate, taka, todayISO } from "../../lib/format";

// Rooms of a hotel with a date picker: shows the price for the stay and what is still free, and books a room
export default function RoomBooking({ hotel, rooms, roomsSource }) {
  const { t } = useLanguage();
  const today = todayISO();
  const [stay, setStay] = useState({ checkIn: today, checkOut: addDaysISO(today, 1), guests: 2 });
  const [picked, setPicked] = useState(null);
  const bookable = hotel.approvalStatus === "approved";
  const datesOk = stay.checkIn >= today && stay.checkOut > stay.checkIn;
  const avail = useApi(bookable && datesOk ? `/api/hotels/${hotel.slug}/availability${qs(stay)}` : null);
  const byType = Object.fromEntries((avail.data?.rooms || []).map((r) => [r.type, r]));
  const nights = avail.data?.nights;

  const setCheckIn = (checkIn) => setStay((s) => ({ ...s, checkIn, checkOut: s.checkOut > checkIn ? s.checkOut : addDaysISO(checkIn, 1) }));

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-ink">{t("Rooms")}</h2>
          <span className="text-xs text-muted">{roomsSource === "listings" ? "Listed and kept up to date by the hotel" : "From the hotel's registration"}</span>
        </div>
        {bookable ? (
          <div className="flex flex-wrap items-end gap-3" aria-label="Your stay">
            <label className="text-xs text-muted">{t("Check-in")}
              <input type="date" className="input mt-1 h-10 w-[160px]" min={today} value={stay.checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </label>
            <label className="text-xs text-muted">{t("Check-out")}
              <input type="date" className="input mt-1 h-10 w-[160px]" min={addDaysISO(stay.checkIn, 1)} value={stay.checkOut}
                onChange={(e) => setStay({ ...stay, checkOut: e.target.value })} />
            </label>
            <label className="text-xs text-muted">{t("Guests")}
              <select className="input mt-1 h-10 w-[90px]" value={stay.guests} onChange={(e) => setStay({ ...stay, guests: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <div className="pb-2.5 text-sm text-muted">{nights ? `${nights} night${nights > 1 ? "s" : ""}` : ""}</div>
          </div>
        ) : (
          <span className="rounded-[6px] bg-pending-soft px-3 py-1.5 text-xs text-pending">{t("Booking opens once the Tourism Board verifies this hotel")}</span>
        )}
      </div>
      {bookable && !datesOk && <p className="mb-3 text-sm text-pending">{t("Pick a check-in from today on and a check-out after it.")}</p>}
      <ErrorNote error={avail.error} onRetry={avail.reload} className="mb-3" />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rooms.map((r) => {
          const a = byType[r.type];
          return (
            <article key={r._id || r.type} className="card flex flex-col overflow-hidden">
              <SafeImage src={r.imageUrl} alt={r.type} className="h-36 w-full" icon="bed" />
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-ink">{r.type}</div>
                    <div className="text-xs text-muted">{r.category ? `${r.category} · ` : ""}Sleeps {r.capacity}</div>
                  </div>
                  <div className="text-right"><div className="font-semibold text-ink">{taka(r.pricePerNight)}</div><div className="text-[11px] text-muted">{t("base rate / night")}</div></div>
                </div>
                {r.description && <p className="mt-2 text-xs leading-5 text-ink-2">{r.description}</p>}
                {r.amenities?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{r.amenities.map((x) => <span key={x} className="rounded-full bg-page px-2 py-0.5 text-[11px] text-ink-2">{x}</span>)}</div>}
                {bookable && (
                  <div className="mt-auto pt-4"><div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                    <div className="text-xs text-muted">
                      {a ? (
                        <>
                          <span className="text-sm font-semibold text-ink">{taka(a.total)}</span> for {a.nights} night{a.nights > 1 ? "s" : ""}
                          {a.available && a.roomsLeft !== null && a.roomsLeft <= 2 && <div className="text-pending">Only {a.roomsLeft} left</div>}
                          {!a.available && <div className="text-rejected">{a.reason}</div>}
                        </>
                      ) : avail.loading ? t("Checking…") : t("Pick your dates")}
                    </div>
                    <button className="btn-primary h-9 px-4" disabled={!a?.available} onClick={() => setPicked(a)}>{t("Book")}</button>
                  </div></div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {picked && <BookDialog hotel={hotel} room={picked} stay={stay} onClose={() => setPicked(null)} onBooked={avail.reload} />}
    </section>
  );
}

function BookDialog({ hotel, room, stay, onClose, onBooked }) {
  const { t } = useLanguage();
  const { user } = useSession();
  const [form, setForm] = useState({ guestName: user?.name || "", phone: user?.phone || "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  const book = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await api("/api/bookings", {
        method: "POST",
        body: { hotel: hotel.slug, roomType: room.type, checkInDate: stay.checkIn, checkOutDate: stay.checkOut, guests: stay.guests, ...form },
      });
      setDone(res);
      onBooked();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const b = done.booking;
    return (
      <Dialog open onClose={onClose} labelledBy="booked-title">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-verified-soft text-verified"><Icon name="check" size={24} /></div>
        <h2 id="booked-title" className="mt-4 text-xl font-semibold text-ink">{t("Booking confirmed")}</h2>
        <p className="mt-1 text-sm text-ink-2">{b.roomType} at {hotel.name}, {formatDate(b.checkInDate)} – {formatDate(b.checkOutDate)}. Booking <b>{b.bookingRef}</b>.</p>
        <div className="mt-4 flex items-start gap-3 rounded-[8px] border border-line bg-panel px-4 py-3 text-sm text-ink-2">
          <Icon name="mail" size={18} className="mt-0.5 shrink-0 text-brand" />
          <span>Complete payment to receive your 6-digit check-in OTP at <b>{done.emailedTo}</b>.</span>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Link to="/inbox" className="btn-secondary">{t("Open inbox")}</Link>
          <Link to="/trips" className="btn-secondary">My trips</Link>
          <Link to={`/trips/${b.bookingRef}/pay`} className="btn-primary">{t("Pay now")}</Link>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={onClose} labelledBy="book-title">
      <form onSubmit={book}>
        <h2 id="book-title" className="text-xl font-semibold text-ink">{t("Book")} {room.type}</h2>
        <p className="mt-1 text-sm text-muted">{hotel.name}</p>
        <dl className="mt-4 grid grid-cols-2 gap-y-2 rounded-[8px] bg-panel px-4 py-3 text-sm">
          <dt className="text-muted">{t("Check-in")}</dt><dd className="text-right text-ink">{formatDate(stay.checkIn)} from {hotel.checkInTime}</dd>
          <dt className="text-muted">{t("Check-out")}</dt><dd className="text-right text-ink">{formatDate(stay.checkOut)} by {hotel.checkOutTime}</dd>
          <dt className="text-muted">{t("Guests")}</dt><dd className="text-right text-ink">{stay.guests}</dd>
          <dt className="text-muted">Total for {room.nights} night{room.nights > 1 ? "s" : ""}</dt><dd className="text-right font-semibold text-ink">{taka(room.total)}</dd>
        </dl>

        {room.nightlyRates?.length > 0 && (
          <div className="mt-3 rounded-lg border border-line p-3">
            <div className="mb-2 text-sm font-semibold text-ink">
              {t("Nightly price breakdown")}
            </div>
            {room.nightlyRates.map((n) => (
              <div key={n.date} className="flex justify-between gap-3 py-1 text-xs">
                <div>
                  {formatDate(n.date)}
                  {n.seasonName && (
                    <div className="text-brand">
                      {n.seasonName} ({n.adjustmentPercent > 0 ? "+" : ""}{n.adjustmentPercent}%)
                    </div>
                  )}
                </div>
                <span className="font-semibold">{taka(n.rate)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 grid gap-3">
          <label className="text-xs text-muted">{t("Guest name")}
            <input className="input mt-1" required value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} />
          </label>
          <label className="text-xs text-muted">{t("Mobile number")}
            <input className="input mt-1" required inputMode="numeric" placeholder="01XXXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
        </div>
        <p className="mt-3 text-xs text-muted">Your check-in OTP will be emailed to {user?.email} after successful payment.</p>
        <ErrorNote error={error} className="mt-3" />
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? t("Booking…") : `${t("Confirm booking")} · ${taka(room.total)}`}</button>
        </div>
      </form>
    </Dialog>
  );
}
