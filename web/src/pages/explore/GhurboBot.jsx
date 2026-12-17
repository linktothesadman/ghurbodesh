import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { api } from "../../lib/api";
import ItineraryManager from "./ItineraryManager";

const districts = [
  "Bagerhat", "Bandarban", "Barguna", "Barishal",
  "Bhola", "Bogura", "Brahmanbaria", "Chandpur",
  "Chattogram", "Chuadanga", "Cumilla", "Cox's Bazar",
  "Dhaka", "Dinajpur", "Faridpur", "Feni",
  "Gaibandha", "Gazipur", "Gopalganj", "Habiganj",
  "Jamalpur", "Jashore", "Jhalokati", "Jhenaidah",
  "Joypurhat", "Khagrachhari", "Khulna", "Kishoreganj",
  "Kurigram", "Kushtia", "Lakshmipur", "Lalmonirhat",
  "Madaripur", "Magura", "Manikganj", "Meherpur",
  "Moulvibazar", "Munshiganj", "Mymensingh", "Naogaon",
  "Narail", "Narayanganj", "Narsingdi", "Natore",
  "Netrokona", "Nilphamari", "Noakhali", "Pabna",
  "Panchagarh", "Patuakhali", "Pirojpur", "Rajbari",
  "Rajshahi", "Rangamati", "Rangpur", "Satkhira",
  "Shariatpur", "Sherpur", "Sirajganj", "Sunamganj",
  "Sylhet", "Tangail", "Thakurgaon", "Chapainawabganj"
].sort();

const money = n => "৳" + Number(n).toLocaleString("en-US");

export default function GhurboBot() {
  const { t } = useLanguage();
  const [district, setDistrict] = useState("Cox's Bazar");
  const [duration, setDuration] = useState(3);
  const [budget, setBudget] = useState(15000);
  const [groupType, setGroupType] = useState("Couple");
  const [travellers, setTravellers] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState(null);
  const [expanded, setExpanded] = useState([1]);

  function changeGroup(value) {
    setGroupType(value);
    setTravellers(
      value === "Solo" ? 1 :
      value === "Couple" ? 2 : 4
    );
  }

  async function generate(event) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setPlan(null);

    try {
      const response = await api("/api/ghurbobot/generate", {
        method: "POST",
        body: {
          district,
          duration: Number(duration),
          budget: Number(budget),
          groupType,
          travellers: Number(travellers)
        }
      });

      setPlan(response.itinerary);
      setExpanded([1]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function toggleDay(day) {
    setExpanded(previous =>
      previous.includes(day)
        ? previous.filter(item => item !== day)
        : [...previous, day]
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-brand p-8 text-white">
        <div className="text-xs font-semibold uppercase tracking-widest text-white/80">
          {t("AI Travel Assistant")}
        </div>
        <h1 className="mt-2 text-3xl font-bold">GhurboBot</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/90">
          Discover Bangladesh with a personalized AI-generated
          travel itinerary tailored to your budget and preferences.
        </p>
        <div className="mt-4 inline-block rounded-full bg-white/15 px-3 py-1 text-xs">
          Powered by Groq AI
        </div>
      </section>

      <form onSubmit={generate} className="card space-y-5 p-6">
        <div>
          <h2 className="text-lg font-semibold">{t("Plan your adventure")}</h2>
          <p className="mt-1 text-sm text-muted">
            {t("Tell us about your next trip.")}
          </p>
        </div>

        <fieldset disabled={loading}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          <label className="space-y-2 text-sm font-medium">
            <span>{t("Destination district")}</span>
            <select className="input" value={district}
              onChange={e => setDistrict(e.target.value)}>
              {districts.map(d => <option key={d}>{d}</option>)}
            </select>
          </label>

          <label className="space-y-2 text-sm font-medium">
            <span>{t("Trip duration")}</span>
            <select className="input" value={duration}
              onChange={e => setDuration(Number(e.target.value))}>
              {Array.from({length: 14}, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1} {i === 0 ? "day" : "days"}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm font-medium">
            <span>{t("Total group budget (BDT)")}</span>
            <input className="input" type="number"
              min="500" max="1000000" step="1" required
              value={budget}
              onChange={e => setBudget(e.target.value)} />
          </label>

          <label className="space-y-2 text-sm font-medium">
            <span>{t("Group type")}</span>
            <select className="input" value={groupType}
              onChange={e => changeGroup(e.target.value)}>
              {["Solo", "Couple", "Family", "Friends"].map(g => (
                <option key={g} value={g}>{t(g)}</option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm font-medium">
            <span>{t("Number of travellers")}</span>
            <input className="input" type="number"
              min={groupType === "Solo" ? 1 : 2}
              max="20" step="1" required
              disabled={groupType === "Solo" || groupType === "Couple"}
              value={travellers}
              onChange={e => setTravellers(e.target.value)} />
          </label>
        </fieldset>

        <p className="text-xs text-muted">
          Budget covers the whole group at the destination,
          excluding travel from your home city.
        </p>

        <button className="btn-primary w-full"
          disabled={loading} type="submit">
          {t(loading ? "Generating your itinerary..." : "Generate AI itinerary")}
        </button>
      </form>

      {loading && (
        <div className="card py-12 text-center" role="status">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full
            border-4 border-brand-soft border-t-brand" />
          <h3 className="mt-4 font-semibold">
            GhurboBot is planning your trip
          </h3>
          <p className="mt-2 text-sm text-muted">
            Preparing activities, accommodation and estimated costs.
          </p>
        </div>
      )}

      {error && (
        <div role="alert"
          className="rounded-lg bg-rejected-soft p-4 text-sm text-rejected">
          {error}
        </div>
      )}

      <ItineraryManager
        plan={loading ? null : plan}
        onOpen={selected => {
          setPlan(selected);
          setExpanded([1]);
          setError("");
        }}
      />

      {plan && (
        <section className="space-y-5">
          <div>
            <div className="eyebrow">{t("Your personalized itinerary")}</div>
            <h2 className="page-title">
              {plan.duration} days in {plan.destination}
            </h2>
            <p className="text-sm text-muted">
              {plan.groupType} · {plan.travellers} traveller(s)
            </p>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              {plan.summary}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["Your budget", plan.budget, "text-ink"],
              ["Estimated total", plan.totalEstimatedCost, "text-brand"],
              [
                plan.withinBudget ? "Remaining budget" : "Over budget",
                Math.abs(plan.remainingBudget),
                plan.withinBudget ? "text-brand" : "text-rejected"
              ]
            ].map(([label, value, color]) => (
              <div className="card p-5" key={t(label)}>
                <p className="text-sm text-muted">{t(label)}</p>
                <p className={"mt-2 text-2xl font-bold " + color}>
                  {money(value)}
                </p>
              </div>
            ))}
          </div>

          <div className="card space-y-2 p-4">
            <div className="flex justify-between text-sm">
              <span>{t("Budget utilization")}</span>
              <span>
                {Math.round(plan.totalEstimatedCost / plan.budget * 100)}%
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-panel">
              <div
                className={"h-full rounded-full " +
                  (plan.withinBudget ? "bg-brand" : "bg-rejected")}
                style={{
                  width: Math.min(
                    100, plan.totalEstimatedCost / plan.budget * 100
                  ) + "%"
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">{t("Daily itinerary")}</h3>
            <button className="btn-secondary" onClick={() =>
              setExpanded(expanded.length === plan.days.length
                ? [] : plan.days.map(d => d.day))
            }>
              {expanded.length === plan.days.length
                ? "Collapse all" : "Expand all"}
            </button>
          </div>

          {plan.days.map(day => (
            <article className="card overflow-hidden" key={day.day}>
              <button
                className="flex w-full items-center gap-4 p-5 text-left hover:bg-panel"
                aria-expanded={expanded.includes(day.day)}
                onClick={() => toggleDay(day.day)}>
                <div className="flex h-12 w-12 shrink-0 items-center
                  justify-center rounded-lg bg-brand-soft font-bold text-brand">
                  {day.day}
                </div>
                <div className="flex-1">
                  <p className="text-xs text-muted">Day {day.day}</p>
                  <h4 className="font-semibold">{day.title}</h4>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted">{t("Estimated cost")}</p>
                  <p className="font-semibold text-brand">
                    {money(day.estimatedCost)}
                  </p>
                </div>
                <span className="text-muted">
                  {expanded.includes(day.day) ? "−" : "+"}
                </span>
              </button>

              {expanded.includes(day.day) && (
                <div className="grid gap-5 border-t border-line p-5 sm:grid-cols-2">
                  {[
                    ["Morning", day.morning],
                    ["Afternoon", day.afternoon],
                    ["Evening", day.evening],
                    ["Food & dining", day.food],
                    ["Accommodation", day.accommodation],
                    ["Transportation", day.transport]
                  ].map(([label, value]) => (
                    <div key={t(label)}>
                      <p className="text-xs font-semibold uppercase text-brand">
                        {t(label)}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-ink-2">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}

          <div className="rounded-lg border border-line bg-brand-soft p-6">
            <h3 className="font-semibold text-brand">{t("Travel tips")}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-2">
              {plan.travelTips.map((tip, i) => <li key={i}>{tip}</li>)}
            </ul>
          </div>

          <p className="text-xs leading-5 text-muted">
            {plan.disclaimer}
          </p>
        </section>
      )}
    </div>
  );
}
