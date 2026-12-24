import { useLanguage } from "../../lib/LanguageContext";
import { useEffect, useState } from "react";
import { api, qs } from "../../lib/api";
import Icon from "../../components/Icon";

const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const field =
  "w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink";

const button =
  "rounded-lg border border-line bg-panel px-4 py-2 text-sm font-medium hover:bg-line-soft";

const dateLabel = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function OccupancyCalendar() {
  const { t } = useLanguage();
  const [properties, setProperties] = useState([]);
  const [hotel, setHotel] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [type, setType] = useState("all");
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(today());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState({
    room: "",
    start: today(),
    end: "",
    reason: "Maintenance",
  });

  useEffect(() => {
    api("/api/rooms/properties")
      .then((result) => {
        setProperties(result.hotels || []);
        setHotel(result.hotels?.[0]?._id || "");
        if (!result.hotels?.length) setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!hotel) return;
    let active = true;

    setLoading(true);
    setError("");
    setData(null);

    api("/api/occupancy/calendar" + qs({ hotel, month, type }))
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [hotel, month, type, revision]);

  useEffect(() => {
    if (!hotel) return;

    let active = true;

    const refresh = async () => {
      try {
        const result = await api(
          "/api/occupancy/calendar" +
          qs({ hotel, month, type })
        );

        if (active) setData(result);
      } catch (err) {
        console.warn("Calendar refresh failed:", err.message);
      }
    };

    const timer = setInterval(refresh, 15000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [hotel, month, type, revision]);

  function moveMonth(offset) {
    const [year, number] = month.split("-").map(Number);
    const date = new Date(Date.UTC(year, number - 1 + offset, 1));
    const next = date.toISOString().slice(0, 7);
    setMonth(next);
    setSelected(next + "-01");
  }

  function updateForm(key, value) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function createBlock(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await api("/api/occupancy/blocks", {
        method: "POST",
        body: { hotel, ...form },
      });
      setMessage(result.message);
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeBlock(block) {
    if (!window.confirm(
      `Remove maintenance block for room ${block.roomNumber}?`
    )) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const result = await api(
        `/api/occupancy/blocks/${block._id}`,
        { method: "DELETE" }
      );
      setMessage(result.message);
      setRevision((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const days = data?.days || [];
  const current = days.find((day) => day.date === selected);
  const offset = new Date(month + "-01T00:00:00Z").getUTCDay();

  const monthLabel = new Date(
    month + "-01T00:00:00Z"
  ).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const rooms = (data?.rooms || []).filter(
    (room) => type === "all" || room.type === type
  );

  const blocks = (data?.blocks || []).filter(
    (block) => type === "all" || block.roomType === type
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          Occupancy &amp; Availability Calendar
        </h1>
        <p className="mt-1 text-sm text-muted">
          Monitor reservations, room availability and maintenance schedules.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-rejected-soft p-4 text-sm text-rejected">
          {error}
        </div>
      )}

      {message && (
        <div role="status" className="rounded-lg bg-brand-soft p-4 text-sm text-brand">
          {message}
        </div>
      )}

      <div className="grid gap-4 rounded-xl border border-line bg-panel p-5 md:grid-cols-3">
        <label className="space-y-2 text-sm font-medium">
          Property
          <select
            className={field}
            value={hotel}
            onChange={(event) => {
              setHotel(event.target.value);
              setType("all");
              setMessage("");
              updateForm("room", "");
            }}
          >
            {!properties.length && <option value="">No assigned properties</option>}
            {properties.map((property) => (
              <option key={property._id} value={property._id}>
                {property.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2 text-sm font-medium">
          Room category
          <select
            className={field}
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              updateForm("room", "");
            }}
          >
            <option value="all">All room categories</option>
            {(data?.roomTypes || []).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>

        <label className="space-y-2 text-sm font-medium">
          Calendar month
          <input
            type="month"
            className={field}
            value={month}
            onChange={(event) => {
              if (!event.target.value) return;
              setMonth(event.target.value);
              setSelected(event.target.value + "-01");
            }}
          />
        </label>
      </div>

      {loading && <p className="text-sm text-muted">Loading occupancy data...</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {[
              ["Total rooms", current?.total, "text-ink"],
              ["Available", current?.available, "text-brand"],
              ["Reserved", current?.reserved, "text-rejected"],
              ["Blocked", current?.blocked, "text-neutral-ink"],
            ].map(([label, value, color]) => (
              <div key={label} className="rounded-xl border border-line bg-panel p-5">
                <p className="text-sm text-muted">{label}</p>
                <p className={`mt-2 text-3xl font-bold ${color}`}>{value ?? "—"}</p>
                <p className="mt-1 text-xs text-muted">{selected}</p>
              </div>
            ))}
          </div>

          <section className="rounded-xl border border-line bg-panel p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Icon name="calendar" />
                {monthLabel}
              </h2>
              <div className="flex flex-wrap gap-2">
                <button className={button} onClick={() => moveMonth(-1)}>Previous</button>
                <button className={button} onClick={() => {
                  setMonth(today().slice(0, 7));
                  setSelected(today());
                }}>Today</button>
                <button className={button} onClick={() => moveMonth(1)}>Next</button>
                <button className={button} onClick={() => setRevision((v) => v + 1)}>Refresh</button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-4 text-xs font-medium">
              <span className="text-brand">● Available</span>
              <span className="text-rejected">● Reserved / occupied</span>
              <span className="text-neutral-ink">● Maintenance</span>
            </div>

            <div className="overflow-x-auto">
              <div className="grid min-w-[700px] grid-cols-7 gap-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => (
                  <div key={name} className="py-2 text-center text-xs font-semibold text-muted">
                    {name}
                  </div>
                ))}

                {Array.from({ length: offset }, (_, index) => (
                  <div key={`empty-${index}`} />
                ))}

                {days.map((day) => (
                  <button
                    key={day.date}
                    onClick={() => {
                      setSelected(day.date);
                      if (day.date >= today()) {
                        setForm((previous) => ({
                          ...previous,
                          start: day.date,
                          end: "",
                        }));
                      }
                    }}
                    className={`min-h-[120px] space-y-1 rounded-lg border p-2 text-left hover:border-brand ${
                      selected === day.date
                        ? "border-brand ring-2 ring-brand"
                        : "border-line"
                    }`}
                  >
                    <div className="mb-2 text-sm font-semibold">
                      {Number(day.date.slice(-2))}
                    </div>
                    <div className="rounded bg-brand-soft px-2 py-1 text-xs text-brand-dark">
                      {day.available} available
                    </div>
                    <div className="rounded bg-rejected-soft px-2 py-1 text-xs text-rejected">
                      {day.reserved} reserved
                    </div>
                    <div className="rounded bg-neutral-soft px-2 py-1 text-xs text-neutral-ink">
                      {day.blocked} blocked
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5">
            <h2 className="mb-4 text-lg font-semibold">
              Room category breakdown — {selected}
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-muted">
                  <tr>
                    {["Room category", "Total", "Available", "Reserved", "Blocked"].map((name) => (
                      <th key={name} className="p-3">{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(current?.roomTypes || []).map((room) => (
                    <tr key={room.roomType} className="border-b border-line">
                      <td className="p-3 font-medium">{room.roomType}</td>
                      <td className="p-3">{room.total}</td>
                      <td className="p-3 text-brand">{room.available}</td>
                      <td className="p-3 text-rejected">{room.reserved}</td>
                      <td className="p-3 text-neutral-ink">{room.blocked}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5">
            <h2 className="text-lg font-semibold">{t("Block room for maintenance")}</h2>
            <p className="mb-5 mt-1 text-sm text-muted">
              Temporarily remove a physical room from booking availability.
            </p>

            <form onSubmit={createBlock} className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm font-medium">
                Physical room
                <select
                  required
                  className={field}
                  value={form.room}
                  onChange={(event) => updateForm("room", event.target.value)}
                >
                  <option value="">Select a room</option>
                  {rooms.map((room) => (
                    <option key={room._id} value={room._id}>
                      Room {room.roomNumber} — {room.type}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium">
                Reason
                <input
                  required
                  maxLength={200}
                  className={field}
                  value={form.reason}
                  onChange={(event) => updateForm("reason", event.target.value)}
                />
              </label>

              <label className="space-y-2 text-sm font-medium">
                Start date
                <input
                  required
                  type="date"
                  min={today()}
                  className={field}
                  value={form.start}
                  onChange={(event) => updateForm("start", event.target.value)}
                />
              </label>

              <label className="space-y-2 text-sm font-medium">
                End date (room available again)
                <input
                  required
                  type="date"
                  min={form.start}
                  className={field}
                  value={form.end}
                  onChange={(event) => updateForm("end", event.target.value)}
                />
              </label>

              <button
                type="submit"
                disabled={busy || !form.room || !form.end || form.end <= form.start}
                className="rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Processing..." : "Block room"}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-line bg-panel p-5">
            <h2 className="mb-4 text-lg font-semibold">
              Maintenance blocks — {monthLabel}
            </h2>

            {!blocks.length && (
              <p className="text-sm text-muted">
                No maintenance blocks for this month and category.
              </p>
            )}

            <div className="space-y-3">
              {blocks.map((block) => (
                <div
                  key={block._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-4"
                >
                  <div>
                    <p className="font-semibold">
                      Room {block.roomNumber} — {block.roomType}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {dateLabel(block.checkInDate)} – {dateLabel(block.checkOutDate)}
                    </p>
                    <p className="mt-1 text-sm">{block.reason}</p>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => removeBlock(block)}
                    className="rounded-lg border border-rejected/30 px-4 py-2 text-sm font-medium text-rejected hover:bg-rejected-soft disabled:opacity-50"
                  >
                    Remove block
                  </button>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
