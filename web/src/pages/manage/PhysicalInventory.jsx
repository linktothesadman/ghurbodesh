import { useLanguage } from "../../lib/LanguageContext";
import { useEffect, useState } from "react";
import { api, qs } from "../../lib/api";

const EMPTY = {
  roomNumber: "",
  type: "",
  floor: "1"
};

export default function PhysicalInventory({ hotel, onChange }) {
  const { t } = useLanguage();
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    if (!hotel) return;
    setLoading(true);
    try {
      const result = await api(
        `/api/rooms/physical${qs({ hotel })}`
      );
      setRooms(result.rooms || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [hotel]);

  function reset() {
    setEditing(null);
    setForm({ ...EMPTY });
  }

  function edit(room) {
    setEditing(room);
    setForm({
      roomNumber: room.roomNumber,
      type: room.type,
      floor: String(room.floor)
    });
    setError("");
    setNotice("");
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const fields = {
        roomNumber: form.roomNumber.trim(),
        floor: Number(form.floor)
      };

      await api(
        editing
          ? `/api/rooms/physical/${editing._id}`
          : "/api/rooms/physical",
        {
          method: editing ? "PUT" : "POST",
          body: editing
            ? fields
            : { ...fields, hotel, type: form.type.trim() }
        }
      );

      setNotice(editing ? "Room updated" : "Room added");
      reset();
      await load();
      onChange?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(room) {
    if (busy) return;
    if (!window.confirm(
      `Delete physical room ${room.roomNumber}?`
    )) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await api(`/api/rooms/physical/${room._id}`, {
        method: "DELETE"
      });

      if (editing?._id === room._id) reset();
      setNotice("Physical room deleted");
      await load();
      onChange?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const types = [...new Set(rooms.map(r => r.type))].sort();
  const visible = rooms.filter(
    r => filter === "all" || r.type === filter
  );

  return (
    <section className="rounded-xl border p-5 mt-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">
          Physical room inventory
        </h2>
        <p className="text-sm text-muted">
          Manage individual rooms for this property.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          ["Physical rooms", rooms.length],
          ["Inventory types", types.length],
          ["Available status", rooms.filter(
            r => r.status === "available"
          ).length]
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border p-3">
            <div className="text-xl font-bold">{value}</div>
            <div className="text-xs text-muted">{label}</div>
          </div>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="text-sm text-green-700">
          {notice}
        </p>
      )}

      <form onSubmit={save} className="space-y-3">
        <h3 className="font-semibold">
          {editing ? "Edit physical room" : "Add physical room"}
        </h3>

        <fieldset disabled={busy} className="grid gap-3 md:grid-cols-3">
          <label>
            <span className="text-xs text-muted">{t("Room number")}</span>
            <input
              className="input mt-1"
              required
              maxLength={20}
              placeholder="e.g. 401"
              value={form.roomNumber}
              onChange={e => setForm({
                ...form, roomNumber: e.target.value
              })}
            />
          </label>

          <label>
            <span className="text-xs text-muted">
              Inventory category
            </span>
            <input
              className="input mt-1"
              required
              list="physical-inventory-types"
              disabled={Boolean(editing)}
              maxLength={80}
              placeholder="Select or enter category"
              value={form.type}
              onChange={e => setForm({
                ...form, type: e.target.value
              })}
            />
            <datalist id="physical-inventory-types">
              {types.map(type => (
                <option key={type} value={type} />
              ))}
            </datalist>
          </label>

          <label>
            <span className="text-xs text-muted">{t("Floor")}</span>
            <input
              className="input mt-1"
              type="number"
              required
              min={-5}
              max={100}
              step={1}
              value={form.floor}
              onChange={e => setForm({
                ...form, floor: e.target.value
              })}
            />
          </label>
        </fieldset>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={busy || loading}
            className="rounded-lg bg-green-700 text-white px-4 py-2"
          >
            {busy ? "Please wait..." :
              editing ? "Save changes" : "Add physical room"}
          </button>

          {editing && (
            <button type="button" disabled={busy}
              onClick={reset} className="rounded-lg border px-4 py-2">
              {t("Cancel")}
            </button>
          )}
        </div>
      </form>

      <div className="flex items-center gap-3">
        <select
          className="input"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="all">All inventory categories</option>
          {types.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>

        <button type="button" disabled={busy || loading}
          onClick={load} className="rounded-lg border px-4 py-2">
          {t("Refresh")}
        </button>
      </div>

      <div className="overflow-x-auto max-h-96">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b">
              {["Room", "Inventory", "Floor", "Status", "Actions"].map(
                title => <th key={title} className="p-3">{title}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {visible.map(room => (
              <tr key={room._id} className="border-b">
                <td className="p-3 font-semibold">{room.roomNumber}</td>
                <td className="p-3">{room.type}</td>
                <td className="p-3">{room.floor}</td>
                <td className="p-3 capitalize">{room.status}</td>
                <td className="p-3 whitespace-nowrap">
                  <button
                    disabled={busy || room.status !== "available"}
                    onClick={() => edit(room)}
                    className="text-blue-600 mr-3 disabled:opacity-40"
                  >Edit</button>
                  <button
                    disabled={busy || loading || room.status !== "available"}
                    onClick={() => remove(room)}
                    title="Delete physical room, subject to reservation and maintenance protection"
                    className="text-red-600 disabled:opacity-40"
                  >Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {loading && <p className="p-4">Loading rooms...</p>}
        {!loading && !visible.length && (
          <p className="p-4 text-muted">No physical rooms found.</p>
        )}
      </div>

      <p className="text-xs text-muted">
        Room status is managed by front desk and occupancy operations.
        Rooms with reservation history, active reservations or maintenance records are protected from deletion.
      </p>
    </section>
  );
}
