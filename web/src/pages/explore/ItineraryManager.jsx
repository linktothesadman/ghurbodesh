import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";

const BASE = "/api/ghurbobot/itineraries";

const fields = [
  ["title", "Day title"],
  ["morning", "Morning"],
  ["afternoon", "Afternoon"],
  ["evening", "Evening"],
  ["food", "Food & dining"],
  ["accommodation", "Accommodation"],
  ["transport", "Transportation"]
];

function exportPDF(plan, title) {
  const win = window.open("", "_blank");
  if (!win) throw new Error("Please allow pop-ups to export PDF.");

  const doc = win.document;
  doc.title = title;

  const style = doc.createElement("style");
  style.textContent = `
    @page { size: A4; margin: 16mm; }
    body { font: 14px Arial, sans-serif; color: #24352e;
           max-width: 850px; margin: 25px auto; padding: 12px; }
    h1, h2, h3 { color: #14664d; }
    h1 { border-bottom: 2px solid #14664d; padding-bottom: 12px; }
    p { line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
    section { border: 1px solid #ddd; border-radius: 8px;
              padding: 16px; margin: 16px 0; }
    h2, h3 { break-after: avoid; }
    @media print { body { margin: 0; padding: 0; } }
  `;
  doc.head.appendChild(style);

  function add(tag, text, parent = doc.body) {
    const el = doc.createElement(tag);
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  add("h1", "GhurboDesh | Travel Itinerary");
  add("h2", title);
  add("p", `${plan.duration} days | ${plan.destination} | ${plan.travellers} traveller(s)`);
  add("p", plan.summary);

  const budget = add("section", "");
  add("h3", "Budget Summary", budget);
  add("p", `Budget: BDT ${plan.budget.toLocaleString()}`, budget);
  add("p", `Estimated total: BDT ${plan.totalEstimatedCost.toLocaleString()}`, budget);
  add("p", `${plan.withinBudget ? "Remaining budget" : "Over budget"}: BDT ${Math.abs(plan.remainingBudget).toLocaleString()}`, budget);

  plan.days.forEach(day => {
    const section = add("section", "");
    add("h2", `Day ${day.day}: ${day.title}`, section);

    fields.slice(1).forEach(([key, label]) => {
      add("h3", label, section);
      add("p", day[key], section);
    });

    add("p", `Estimated cost: BDT ${day.estimatedCost.toLocaleString()}`, section);
  });

  add("h2", "Travel Tips");
  plan.travelTips.forEach(tip => add("p", "• " + tip));
  add("p", plan.disclaimer);
  add("p", "Generated with GhurboBot — GhurboDesh");

  win.opener = null;
  win.focus();
  win.print();
}

export default function ItineraryManager({ plan, onOpen }) {
  const { t } = useLanguage();
  const { data, loading, error, reload } = useApi(BASE);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [editing, setEditing] = useState(null);

  const items = data?.itineraries || [];

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setFailure("");
    setMessage("");

    try {
      await action();
    } catch (err) {
      setFailure(err.message);
    } finally {
      setBusy(false);
    }
  }

  function save() {
    run(async () => {
      await api(BASE, {
        method: "POST",
        body: { plan }
      });
      setMessage("Itinerary saved successfully.");
      reload();
    });
  }

  function remove(item) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;

    run(async () => {
      await api(`${BASE}/${item._id}`, { method: "DELETE" });
      if (editing?._id === item._id) setEditing(null);
      setMessage("Itinerary deleted.");
      reload();
    });
  }

  function changeDay(index, field, value) {
    setEditing(previous => ({
      ...previous,
      plan: {
        ...previous.plan,
        days: previous.plan.days.map((day, i) =>
          i === index ? { ...day, [field]: value } : day
        )
      }
    }));
  }

  function update(event) {
    event.preventDefault();

    run(async () => {
      const result = await api(`${BASE}/${editing._id}`, {
        method: "PATCH",
        body: {
          title: editing.title,
          plan: editing.plan
        }
      });

      onOpen(result.itinerary.plan);
      setEditing(null);
      setMessage("Itinerary updated successfully.");
      reload();
    });
  }

  return (
    <section className="card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">{t("Your travel plans")}</div>
          <h2 className="text-lg font-semibold">{t("My Saved Itineraries")}</h2>
          <p className="text-sm text-muted">
            Save, customize and export your travel plans.
          </p>
        </div>

        {plan && (
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={busy} onClick={save}>
              {t("Save itinerary")}
            </button>
            <button className="btn-secondary" disabled={busy}
              onClick={() => run(() => exportPDF(plan, `${plan.duration} days in ${plan.destination}`))}>
              {t("Export PDF")}
            </button>
          </div>
        )}
      </div>

      {message && <p role="status" className="rounded-lg bg-brand-soft p-3 text-sm text-brand">{message}</p>}
      {failure && <p role="alert" className="text-sm text-rejected">{failure}</p>}
      {error && <p className="text-sm text-rejected">{error.message}</p>}
      {loading && <p className="text-sm text-muted">Loading saved itineraries...</p>}

      {!loading && !error && !items.length && (
        <p className="text-sm text-muted">No saved itineraries yet. Generate a plan to get started.</p>
      )}

      {items.map(item => (
        <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-4">
          <div>
            <h3 className="font-semibold">{item.title}</h3>
            <p className="text-sm text-muted">
              {item.plan.duration} days · {item.plan.travellers} traveller(s) · BDT {item.plan.totalEstimatedCost.toLocaleString()}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" disabled={busy}
              onClick={() => onOpen(item.plan)}>{t("View")}</button>
            <button className="btn-secondary" disabled={busy}
              onClick={() => setEditing(structuredClone(item))}>{t("Edit")}</button>
            <button className="btn-secondary" disabled={busy}
              onClick={() => run(() => exportPDF(item.plan, item.title))}>{t("Export PDF")}</button>
            <button className="btn-secondary text-rejected" disabled={busy}
              onClick={() => remove(item)}>{t("Delete")}</button>
          </div>
        </div>
      ))}

      {editing && (
        <form onSubmit={update} className="space-y-4 rounded-lg border border-line p-5">
          <h3 className="font-semibold">{t("Edit itinerary")}</h3>
          <fieldset disabled={busy} className="space-y-4">
            <label className="block text-sm">
              {t("Itinerary title")}
              <input className="input mt-1" required maxLength={150}
                value={editing.title}
                onChange={e => setEditing({ ...editing, title: e.target.value })} />
            </label>

            <label className="block text-sm">
              {t("Total budget (BDT)")}
              <input className="input mt-1" type="number" required min="500" max="1000000"
                value={editing.plan.budget}
                onChange={e => setEditing({
                  ...editing,
                  plan: { ...editing.plan, budget: Number(e.target.value) }
                })} />
            </label>

            {editing.plan.days.map((day, index) => (
              <div key={day.day} className="space-y-3 rounded-lg border border-line p-4">
                <h4 className="font-semibold text-brand">Day {day.day}</h4>
                {fields.map(([field, label]) => (
                  <label key={field} className="block text-sm">
                    {t(label)}
                    <textarea className="input mt-1" rows={2} maxLength={3000}
                      value={day[field]}
                      onChange={e => changeDay(index, field, e.target.value)} />
                  </label>
                ))}
                <label className="block text-sm">
                  {t("Estimated daily cost (BDT)")}
                  <input className="input mt-1" type="number" required min="0" max="10000000" step="0.01"
                    value={day.estimatedCost}
                    onChange={e => changeDay(index, "estimatedCost", Number(e.target.value))} />
                </label>
              </div>
            ))}
          </fieldset>

          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              {t(busy ? "Saving..." : "Save changes")}
            </button>
            <button type="button" className="btn-secondary" disabled={busy}
              onClick={() => setEditing(null)}>{t("Cancel")}</button>
          </div>
        </form>
      )}
    </section>
  );
}
