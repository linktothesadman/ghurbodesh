import { useLanguage } from "../../lib/LanguageContext";
import HotelPhotoManager from "./HotelPhotoManager";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../../components/Icon";
import Dialog from "../../components/Dialog";
import SafeImage from "../../components/SafeImage";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api, qs, getToken } from "../../lib/api";
import { taka } from "../../lib/format";
import PhysicalInventory from "./PhysicalInventory";

const ROOM_TYPES = ["Suite", "Double", "Family", "Single", "Twin"];
const AMENITIES = ["Wi-Fi", "Air conditioning", "Breakfast", "Parking", "Balcony", "Kitchenette"];
const EMPTY = { inventoryType: "", roomName: "", roomType: "Suite", baseRate: "", guestCapacity: 2, amenities: [], description: "", imageUrl: "" };

// Property & Room Listing CRUD: create, edit, publish/unpublish and delete the rooms guests see
export default function RoomListings() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const hotels = useApi("/api/rooms/properties");
  const requestedHotel = params.get("hotel");
  const properties = hotels.data?.hotels || [];

  const selectedProperty = requestedHotel
    ? properties.find(h => h.slug === requestedHotel)
    : properties.find(h => h.slug === "srimangal-tea-valley-resort") || properties[0];

  const hotel = selectedProperty?.slug;
  const [hotelPhotoBusy, setHotelPhotoBusy] = useState(false);
  const [filters, setFilters] = useState({ search: "", type: "all", status: "all" });
  const [search, setSearch] = useState("");

  const rooms = useApi(hotel ? `/api/rooms${qs({ hotel, ...filters })}` : null);
  const stats = useApi(hotel ? `/api/rooms/stats/summary?hotel=${hotel}` : null);
  const inventory = useApi(hotel ? `/api/rooms/inventory${qs({ hotel })}` : null);
  const [editing, setEditing] = useState(null); // null = new room
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => { // new hotel: start a fresh form
    setEditing(null);
    setForm(EMPTY);
  }, [hotel]);

  const reload = () => { rooms.reload(); stats.reload(); inventory.reload(); };
  const startNew = () => { setEditing(null); setForm(EMPTY); setError(null); };
  const startEdit = (r) => {
    setEditing(r);
    setForm({ inventoryType: r.inventoryType || "", roomName: r.roomName, roomType: r.roomType, baseRate: String(r.baseRate), guestCapacity: r.guestCapacity, amenities: r.amenities, description: r.description, imageUrl: r.imageUrl });
    setError(null);
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleAmenity = (a) => setForm((f) => ({ ...f, amenities: f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] }));

  async function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!hotel) {
      return setError(new Error("Select a property first"));
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return setError(new Error("Choose a JPEG, PNG or WebP image"));
    }

    if (file.size > 5 * 1024 * 1024) {
      return setError(new Error("Image must be smaller than 5 MB"));
    }

    setUploading(true);
    setError(null);

    try {
      const data = new FormData();
      data.append("hotel", hotel);
      data.append("image", file);

      const response = await fetch("/api/rooms/images", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${getToken()}`
        },
        body: data
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Image upload failed");
      }

      setForm((f) => ({ ...f, imageUrl: result.imageUrl }));
      setNotice("Image uploaded successfully. Save the room to apply it.");
    } catch (err) {
      setError(err);
    } finally {
      setUploading(false);
    }
  }

  async function save(status) {
    if (uploading) return;
    if (status === "published" && !form.inventoryType) {
      return setError(new Error("Link physical inventory before publishing"));
    }
    if (!form.roomName.trim()) return setError(new Error("Room name is required"));
    if (!(Number(form.baseRate) > 0)) return setError(new Error("Base rate must be more than 0"));
    setBusy(true);
    setError(null);
    const body = { ...form, baseRate: Number(form.baseRate), guestCapacity: Number(form.guestCapacity), status };
    try {
      const d = editing
        ? await api(`/api/rooms/${editing._id}`, { method: "PUT", body })
        : await api("/api/rooms", { method: "POST", body: { ...body, hotel } });
      setNotice(`${d.room.roomName}: ${d.message.toLowerCase()}`);
      startNew();
      reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(r, status) {
    try {
      await api(`/api/rooms/${r._id}/status`, { method: "PATCH", body: { status } });
      setNotice(`${r.roomName} is now ${status}`);
      reload();
    } catch (err) {
      setError(err);
    }
  }

  async function remove() {
    try {
      await api(`/api/rooms/${deleting._id}`, { method: "DELETE" });
      setNotice(`${deleting.roomName} was deleted`);
      if (editing?._id === deleting._id) startNew();
      setDeleting(null);
      reload();
    } catch (err) {
      setError(err);
      setDeleting(null);
    }
  }

  const s = stats.data || { all: 0, published: 0, drafts: 0 };
  const hotelName = hotels.data?.hotels?.find((h) => h.slug === hotel)?.name;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{t("Manage your property")}</div>
          <h1 className="page-title mt-1">{t("Room listings")}</h1>
          <p className="mt-1 text-[15px] text-muted">Create, update and publish the rooms guests see. Keep rates, capacity and amenities current.</p>
        </div>
        <label className="w-full sm:w-[280px]">
          <span className="text-xs text-muted">{t("Property")}</span>
          <select disabled={uploading || busy || hotelPhotoBusy} className="input mt-1" value={hotel || ""} onChange={(e) => setParams({ hotel: e.target.value })}>
            {(hotels.data?.hotels || []).map((h) => <option key={h._id} value={h.slug}>{h.name}</option>)}
          </select>
          {hotel && <Link to={`/hotels/${hotel}`} target="_blank" className="mt-1.5 block text-right text-xs font-medium text-brand hover:underline">View the guest page ↗</Link>}
        </label>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-[8px] border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand" role="status">
          <span>{notice}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><Icon name="x" size={16} /></button>
        </div>
      )}
      <ErrorNote error={hotels.error} onRetry={hotels.reload} />
      {hotels.data && !hotels.data.hotels.length && (
        <div className="rounded-[8px] border border-line bg-panel px-5 py-4 text-sm text-ink-2">
          No hotels are assigned to your account yet. Ask a Tourism Board admin to add your hotel to your account.
        </div>
      )}

      <div id="hotel-photo-management">
        {hotel && (
          <HotelPhotoManager
            key={`hotel-photos-${selectedProperty._id}`}
            hotel={selectedProperty._id}
            hotelName={selectedProperty.name}
            onBusy={setHotelPhotoBusy}
          />
        )}
      </div>


      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[1fr_400px]">
        <section className="card min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">{t("Your rooms")}</h2>
            <button className="btn-primary" disabled={uploading || busy} onClick={startNew}><Icon name="plus" size={16} /> Add new room</button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_150px_150px]">
            <form onSubmit={(e) => { e.preventDefault(); setFilters((f) => ({ ...f, search: search.trim() })); }}>
              <input className="input" placeholder="Search rooms by name, type or amenity" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search rooms" />
            </form>
            <select className="input" value={filters.type} onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))} aria-label="Room type">
              <option value="all">All types</option>
              {ROOM_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <select className="input" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} aria-label="Status">
              <option value="all">Status: All</option><option value="published">Published</option><option value="draft">Draft</option>
            </select>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[["all", `All rooms (${s.all})`], ["published", `Published (${s.published})`], ["draft", `Drafts (${s.drafts})`]].map(([key, label]) => (
              <button key={key} onClick={() => setFilters((f) => ({ ...f, status: key }))} aria-pressed={filters.status === key}
                className={`h-8 rounded-[6px] px-3 text-[13px] font-medium ${filters.status === key ? "bg-brand text-white" : "border border-line bg-surface text-ink-2 hover:bg-panel"}`}>{label}</button>
            ))}
          </div>

          <div className="mt-5 space-y-3">
            {rooms.loading && !rooms.data && <Loading />}
            <ErrorNote error={rooms.error} onRetry={rooms.reload} />
            {rooms.data && (rooms.data.rooms.length ? rooms.data.rooms.map((r) => (
              <div key={r._id} className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[8px] border p-3 sm:flex-nowrap ${editing?._id === r._id ? "border-brand bg-brand-soft/40" : "border-line"}`}>
                <SafeImage src={r.imageUrl} alt="" className="h-16 w-20 shrink-0 rounded-[6px]" icon="bed" />
                <div className="min-w-[150px] flex-1">
                  <div className="font-semibold text-ink">{r.roomName}</div>
                  <div className="text-xs text-muted">
                    Inventory: {r.inventoryType || "Not linked"}
                    {r.inventoryType && ` · ${(inventory.data?.inventory || []).find((i) => i.type === r.inventoryType)?.total ?? "—"} rooms`}
                  </div>
                  <div className="text-xs text-muted">{r.roomType} · Sleeps {r.guestCapacity}{r.amenities.length ? ` · ${r.amenities.join(", ")}` : ""}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-ink">{taka(r.baseRate)}</div>
                  <div className="text-[11px] text-muted">{t("per night")}</div>
                </div>
                <button onClick={() => setStatus(r, r.status === "published" ? "draft" : "published")} title={r.status === "published" ? "Unpublish" : "Publish"}>
                  <StatusBadge status={r.status} className="min-w-[78px] justify-center" />
                </button>
                <button className="btn-secondary h-9 px-3" disabled={uploading || busy} onClick={() => startEdit(r)}><Icon name="edit" size={15} /> {t("Edit")}</button>
                <button className="btn-danger-outline h-9 px-3" onClick={() => setDeleting(r)} aria-label={`Delete ${r.roomName}`}><Icon name="trash" size={15} /></button>
              </div>
            )) : <Empty title="No rooms here yet">Add a room to start taking bookings{hotelName ? ` at ${hotelName}` : ""}.</Empty>)}
          </div>
        </section>

        <form className="panel sticky top-[112px] p-6" onSubmit={(e) => { e.preventDefault(); save("published"); }}>
          <h2 className="text-lg font-semibold text-ink">{editing ? "Edit room" : "Add a room"}</h2>
          <p className="mt-1 text-xs text-muted">{editing ? `Editing ${editing.roomName}.` : "Guests will see this listing once you publish it."}</p>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <label className="col-span-2"><span className="text-xs text-muted">{t("Room name")}</span><input className="input mt-1 bg-surface" value={form.roomName} onChange={set("roomName")} placeholder="Tea Garden Suite" /></label>
            <label className="col-span-2"><span className="text-xs text-muted">{t("Room category")}</span>
              <select className="input mt-1 bg-surface" value={form.roomType} onChange={set("roomType")}>{ROOM_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </label>

            <label className="col-span-2">
              <span className="text-xs text-muted">
                Physical room inventory
              </span>
              <select
                className="input mt-1 bg-surface"
                value={form.inventoryType}
                onChange={set("inventoryType")}
                disabled={Boolean(editing?.inventoryType) || busy || uploading || inventory.loading || Boolean(inventory.error)}
              >
                <option value="">Not linked — draft only</option>
                {(inventory.data?.inventory || []).map((item) => (
                  <option
                    key={item.type}
                    value={item.type}
                    disabled={Boolean(item.listingId && item.listingId !== editing?._id)}
                  >
                    {item.type} — {item.total} rooms
                    {item.listingName ? ` (Linked: ${item.listingName})` : ""}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted">
                {editing?.inventoryType
                  ? "Inventory link is locked to protect reservations."
                  : "Select the physical rooms this listing represents."}
              </p>
              <ErrorNote error={inventory.error} onRetry={inventory.reload} />
            </label>
            <label><span className="text-xs text-muted">{t("Base rate (৳ per night)")}</span><input className="input mt-1 bg-surface" type="number" min="1" value={form.baseRate} onChange={set("baseRate")} placeholder="8500" /></label>
            <label><span className="text-xs text-muted">{t("Guest capacity")}</span>
              <select className="input mt-1 bg-surface" value={form.guestCapacity} onChange={set("guestCapacity")}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} guest{n > 1 ? "s" : ""}</option>)}
              </select>
            </label>
            <div className="col-span-2">
              <span className="text-xs text-muted">{t("Amenities")}</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {AMENITIES.map((a) => {
                  const on = form.amenities.includes(a);
                  return <button key={a} type="button" onClick={() => toggleAmenity(a)} aria-pressed={on}
                    className={`h-8 rounded-[6px] px-3 text-xs font-medium ${on ? "bg-brand text-white" : "border border-line bg-surface text-ink-2"}`}>{a}</button>;
                })}
              </div>
            </div>
            <label className="col-span-2"><span className="text-xs text-muted">{t("Description")}</span>
              <textarea className="input mt-1 h-24! resize-none bg-surface py-2" value={form.description} onChange={set("description")} placeholder="Describe the room, the view and what makes it special." />
            </label>
          <div className="col-span-2 space-y-3">
            <span className="text-xs font-medium text-muted">
              Room photograph
            </span>

            {form.imageUrl && (
              <div className="overflow-hidden rounded-lg border border-line">
                <SafeImage
                  key={form.imageUrl}
                  src={form.imageUrl}
                  alt="Room photograph preview"
                  className="h-44 w-full"
                  icon="bed"
                />
              </div>
            )}

            <label className="block">
              <input
                className="block w-full rounded-lg border border-line p-3 text-sm"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading || busy || !hotel}
                onChange={uploadImage}
              />
            </label>

            <p className="text-xs text-muted">
              {uploading
                ? "Uploading photograph..."
                : "JPEG, PNG or WebP. Maximum 5 MB."}
            </p>

            <label className="block">
              <span className="text-xs text-muted">
                Or use an image link
              </span>
              <input
                className="input mt-1 bg-surface"
                type="text"
                value={form.imageUrl}
                disabled={uploading || busy}
                onChange={set("imageUrl")}
                placeholder="https://example.com/room.jpg"
              />
            </label>

            {form.imageUrl && (
              <button
                type="button"
                disabled={uploading || busy}
                className="btn-secondary w-full"
                onClick={() => setForm((f) => ({ ...f, imageUrl: "" }))}
              >
                Remove photograph
              </button>
            )}
          </div>
          </div>
          <ErrorNote error={error} className="mt-4" />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button className="btn-primary h-11" disabled={busy || uploading}>{editing ? "Save & publish" : "Publish room"}</button>
            <button type="button" className="btn-secondary h-11" disabled={busy || uploading} onClick={() => save("draft")}>Save draft</button>
          </div>
          {editing && <button type="button" className="mt-3 w-full text-center text-xs text-muted hover:text-ink" disabled={uploading || busy} onClick={startNew}>{t("Cancel editing")}</button>}
        </form>
      </div>

      {hotel && (
        <PhysicalInventory
          key={`physical-inventory-${hotel}`}
          hotel={hotel}
          onChange={reload}
        />
      )}

      <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)} labelledBy="delete-room">
        <h2 id="delete-room" className="text-lg font-semibold text-ink">{t("Delete this room?")}</h2>
        <p className="mt-2 text-sm text-muted">{deleting?.roomName} will be removed and guests will no longer see it. This can't be undone.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-secondary h-10 px-5" onClick={() => setDeleting(null)} data-autofocus>Cancel</button>
          <button className="btn-danger h-10 px-5" onClick={remove}>{t("Delete room")}</button>
        </div>
      </Dialog>
    </div>
  );
}
