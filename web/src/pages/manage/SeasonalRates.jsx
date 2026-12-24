import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { taka } from "../../lib/format";

const empty = {
  name: "",
  inventoryType: "",
  startDate: "",
  endDate: "",
  adjustmentPercent: 25,
  active: true
};

const field = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm";
const primary = "rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "rounded-lg border border-line px-3 py-2 text-sm";

export default function SeasonalRates() {
  const { t } = useLanguage();
  const properties = useApi("/api/frontdesk/properties");
  const [selected, setSelected] = useState("");
  const hotels = properties.data?.hotels || properties.data?.properties || [];
  const hotel = selected || hotels[0]?._id || "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">{t("Seasonal Rates")}</h1>
        <p className="mt-1 text-sm text-muted">
          Adjust room prices for holidays, peak seasons and off-seasons.
        </p>
      </div>

      {properties.error && <p className="text-rejected">{String(properties.error)}</p>}

      <div className="rounded-xl border border-line bg-surface p-5">
        <label className="mb-2 block text-sm font-semibold">{t("Select property")}</label>
        <select className={field} value={hotel}
          onChange={e => setSelected(e.target.value)}>
          <option value="">Select property</option>
          {hotels.map(h => (
            <option key={h._id} value={h._id}>{h.name}</option>
          ))}
        </select>
      </div>

      {hotel && <RateEditor key={hotel} hotel={hotel} />}
    </div>
  );
}


function RateEditor({ hotel }) {
  const { t } = useLanguage();

  const { data, loading, error, reload } =
    useApi(`/api/seasonal-rates/${hotel}`);


  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");

  const rooms = data?.rooms || [];
  const rules = data?.rules || [];
  const room = rooms.find(r =>
    (r.inventoryType || r.type) === form.inventoryType
  );

  const change = (key, value) =>
    setForm(f => ({ ...f, [key]: value }));

  function reset() {
    setEditing("");
    setForm({ ...empty });
  }

  async function perform(action, success) {
    setBusy(true);
    setFailure("");
    setMessage("");

    try {
      await action();
      setMessage(success);
      reload();
    } catch (e) {
      setFailure(e.message || "Operation failed");
    } finally {
      setBusy(false);
    }
  }

  function save(e) {
    e.preventDefault();

    const payload = {
      name: form.name,
      startDate: form.startDate,
      endDate: form.endDate,
      adjustmentPercent: Number(form.adjustmentPercent),
      active: form.active
    };

    perform(async () => {
      if (editing) {
        await api(`/api/seasonal-rates/${editing}`, {
          method: "PATCH",
          body: payload
        });
      } else {
        await api("/api/seasonal-rates", {
          method: "POST",
          body: {
            ...payload,
            hotel,
            inventoryType: form.inventoryType
          }
        });
      }
      reset();
    }, "Seasonal rate saved successfully.");
  }

  function edit(rule) {
    setEditing(rule._id);
    setForm({
      name: rule.name,
      inventoryType: rule.inventoryType,
      startDate: rule.startDate,
      endDate: rule.endDate,
      adjustmentPercent: rule.adjustmentPercent,
      active: rule.active
    });
    setFailure("");
    setMessage("");
  }

  return (
    <div className="space-y-6">
      {failure && <div className="rounded-lg bg-rejected-soft p-3 text-sm text-rejected">{failure}</div>}
      {message && <div className="rounded-lg bg-brand-soft p-3 text-sm text-brand">{message}</div>}
      {error && <p className="text-rejected">{String(error)}</p>}

      <form onSubmit={save} className="rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-4 text-lg font-bold">
          {editing ? "Edit seasonal rate" : "Create seasonal rate"}
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>{t("Season name")}</span>
            <input required maxLength={100} className={field}
              placeholder="Christmas Holiday" value={form.name}
              onChange={e => change("name", e.target.value)} />
          </label>

          <label className="space-y-1 text-sm">
            <span>{t("Room category")}</span>
            <select required disabled={!!editing} className={field}
              value={form.inventoryType}
              onChange={e => change("inventoryType", e.target.value)}>
              <option value="">Select room category</option>
              {rooms.map(r => (
                <option key={r.inventoryType || r.type}
                  value={r.inventoryType || r.type}>
                  {r.type} — {taka(r.pricePerNight)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span>{t("Start date")}</span>
            <input required type="date" className={field}
              value={form.startDate}
              onChange={e => change("startDate", e.target.value)} />
          </label>

          <label className="space-y-1 text-sm">
            <span>{t("End date (inclusive)")}</span>
            <input required type="date" className={field}
              min={form.startDate} value={form.endDate}
              onChange={e => change("endDate", e.target.value)} />
          </label>

          <label className="space-y-1 text-sm">
            <span>{t("Price adjustment (%)")}</span>
            <input required type="number" min="-90" max="300"
              step="0.01" className={field}
              value={form.adjustmentPercent}
              onChange={e => change("adjustmentPercent", e.target.value)} />
            <p className="text-xs text-muted">
              Positive increases price. Negative gives a discount.
            </p>
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active}
              onChange={e => change("active", e.target.checked)} />
            Active seasonal rule
          </label>
        </div>

        {room && (
          <div className="mt-4 rounded-lg bg-brand-soft p-4">
            <p className="text-sm">Base nightly rate: {taka(room.pricePerNight)}</p>
            <p className="mt-1 text-xl font-bold text-brand">
              Adjusted rate: {taka(
                room.pricePerNight *
                (1 + Number(form.adjustmentPercent) / 100)
              )}
            </p>
          </div>
        )}

        <div className="mt-5 flex gap-2">
          <button disabled={busy || loading} className={primary}>
            {busy ? "Saving..." : editing ? "Save changes" : "Create rule"}
          </button>
          {editing && (
            <button type="button" disabled={busy}
              className={secondary} onClick={reset}>{t("Cancel edit")}</button>
          )}
        </div>
      </form>

      <div className="rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-4 text-lg font-bold">{t("Seasonal pricing rules")}</h2>

        {loading && <p>{t("Loading...")}</p>}
        {!loading && !rules.length && <p className="text-sm text-muted">No seasonal rules yet.</p>}

        <div className="space-y-3">
          {rules.map(r => (
            <div key={r._id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line p-4">
              <div>
                <p className="font-bold">{r.name}</p>
                <p className="text-sm text-muted">{r.inventoryType}</p>
                <p className="text-sm">{r.startDate} — {r.endDate}</p>
              </div>

              <div>
                <p className="text-lg font-bold text-brand">
                  {r.adjustmentPercent > 0 ? "+" : ""}{r.adjustmentPercent}%
                </p>
                <p className="text-xs">{r.active ? "Active" : "Inactive"}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button disabled={busy} className={secondary}
                  onClick={() => edit(r)}>Edit</button>

                <button disabled={busy} className={secondary}
                  onClick={() => perform(
                    () => api(`/api/seasonal-rates/${r._id}`, {
                      method: "PATCH",
                      body: { active: !r.active }
                    }),
                    "Seasonal rule status updated."
                  )}>
                  {r.active ? "Deactivate" : "Activate"}
                </button>

                <button disabled={busy}
                  className={`${secondary} text-rejected`}
                  onClick={() => {
                    if (window.confirm(`Delete "${r.name}"?`)) {
                      perform(
                        () => api(`/api/seasonal-rates/${r._id}`, {
                          method: "DELETE"
                        }),
                        "Seasonal rule deleted."
                      );
                    }
                  }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
