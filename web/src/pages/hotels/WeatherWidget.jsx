import { useLanguage } from "../../lib/LanguageContext";
import { useEffect, useState } from "react";
import { useApi } from "../../lib/useApi";

function condition(code) {
  if (code == null) return ["🌡️", "Unavailable"];
  if (code === 0) return ["☀️", "Clear sky"];
  if (code <= 2) return ["🌤️", "Partly cloudy"];
  if (code === 3) return ["☁️", "Overcast"];
  if (code <= 48) return ["🌫️", "Fog"];
  if (code <= 57) return ["🌦️", "Drizzle"];
  if (code <= 67) return ["🌧️", "Rain"];
  if (code <= 77) return ["❄️", "Snow"];
  if (code <= 82) return ["🌧️", "Rain showers"];
  if (code <= 86) return ["❄️", "Snow showers"];
  return ["⛈️", "Thunderstorms"];
}

const number = (v, suffix = "") =>
  Number.isFinite(v) ? `${Math.round(v)}${suffix}` : "—";

function Forecast({ latitude, longitude, district }) {
  const { t } = useLanguage();
  const { data, loading, error, reload } = useApi(
    `/api/weather?latitude=${latitude}&longitude=${longitude}`
  );

  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    if (data?.weather && !loading && !error) {
      setLastUpdated(new Date());
    }
  }, [data, loading, error]);

  const weather = data?.weather;
  const current = weather?.current;
  const daily = weather?.daily;
  const [symbol, description] = condition(current?.weather_code);

  const advice = [];

  if (daily?.precipitation_probability_max?.some(v => v >= 50))
    advice.push("Carry an umbrella or raincoat.");

  if (daily?.temperature_2m_min?.some(v => v <= 15))
    advice.push("Pack warm clothing for cooler mornings and evenings.");

  if (daily?.temperature_2m_max?.some(v => v >= 35))
    advice.push("Stay hydrated and avoid prolonged exposure to heat.");

  if (daily?.weather_code?.some(v => v === 45 || v === 48))
    advice.push("Fog may reduce visibility during travel.");

  if (daily?.weather_code?.some(v => v >= 95))
    advice.push("Thunderstorms are forecast. Check official weather warnings before travelling.");

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">{t("Plan your journey")}</div>
          <h2 className="text-lg font-semibold text-ink">
            {t("Weather Advisory")} — {district}
          </h2>
          <a href="https://open-meteo.com/"
             target="_blank" rel="noreferrer"
             className="text-xs text-muted hover:underline">
            Powered by Open-Meteo
          </a>
        </div>
        <div className="text-right">
          <button className="btn-secondary"
                  onClick={reload} disabled={loading}>
            {loading ? t("Refreshing...") : t("Refresh weather")}
          </button>
          <div className="mt-1 text-xs text-muted" role="status">
            {loading ? t("Fetching latest forecast...") :
              error ? t("Refresh failed. Try again.") :
              lastUpdated ? t("Last refreshed:") + " " +
                lastUpdated.toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Dhaka"
                }) : ""}
          </div>
        </div>
      </div>

      {loading && !weather && (
        <p className="mt-4 text-sm text-muted">{t("Loading weather forecast...")}</p>
      )}

      {error && (
        <p className="mt-4 text-sm text-muted">
          {t("Weather temporarily unavailable. Please try again.")}
        </p>
      )}

      {current && daily && !error && (
        <>
          <div className="mt-5 flex items-center gap-5 rounded-xl bg-brand-soft p-5">
            <span className="text-5xl">{symbol}</span>
            <div>
              <div className="text-3xl font-semibold text-ink">
                {number(current.temperature_2m, "°C")}
              </div>
              <div className="text-sm text-ink">{t(description)}</div>
              <div className="text-xs text-muted">
                {t("Humidity")}: {number(current.relative_humidity_2m, "%")}
              </div>
            </div>
          </div>

          <h3 className="mt-5 text-sm font-semibold text-ink">
            {t("7-day forecast")}
          </h3>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {daily.time.map((date, i) => {
              const [icon, label] = condition(daily.weather_code[i]);
              return (
                <div key={date}
                     className="rounded-lg border border-line p-3 text-center">
                  <div className="text-xs font-semibold text-ink">
                    {new Date(date + "T12:00:00+06:00")
                      .toLocaleDateString("en-GB", {
                        weekday: "short", day: "numeric",
                        month: "short", timeZone: "Asia/Dhaka"
                      })}
                  </div>
                  <div className="my-2 text-2xl">{icon}</div>
                  <div className="text-xs text-muted">{t(label)}</div>
                  <div className="mt-2 text-sm font-semibold text-ink">
                    {number(daily.temperature_2m_max[i], "°")}
                    {" / "}
                    {number(daily.temperature_2m_min[i], "°")}
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {t("Rain")}: {number(daily.precipitation_probability_max[i], "%")}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 rounded-lg bg-brand-soft p-4">
            <h3 className="font-semibold text-ink">{t("Travel advice")}</h3>
            <div className="mt-1 space-y-1 text-sm text-ink-2">
              {advice.length
                ? advice.map(item => <p key={item}>{t(item)}</p>)
                : <p>{t("No special precautions indicated by this forecast. Check conditions before travelling.")}</p>}
            </div>
          </div>

          <p className="mt-3 text-xs text-muted">
            {t("Forecast time")}: {current.time?.replace("T", " ")}
            {" · Bangladesh time · Forecasts may change."}
          </p>
        </>
      )}
    </section>
  );
}

export default function WeatherWidget({ hotel }) {
  const { t } = useLanguage();
  const lat = hotel.location?.lat;
  const lon = hotel.location?.lng;

  if (lat == null || lon == null ||
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lon)) ||
      Number(lat) < 20 || Number(lat) > 27 ||
      Number(lon) < 88 || Number(lon) > 93) {
    return (
      <section className="card p-5">
        <h2 className="font-semibold text-ink">{t("Weather Advisory")}</h2>
        <p className="mt-1 text-sm text-muted">
          {t("Weather forecast unavailable for this property's location.")}
        </p>
      </section>
    );
  }

  return <Forecast key={`${lat}:${lon}`}
                   latitude={lat} longitude={lon}
                   district={hotel.district} />;
}
