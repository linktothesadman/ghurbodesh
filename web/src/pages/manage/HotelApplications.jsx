import { useLanguage } from "../../lib/LanguageContext";
import HotelPhotoUploader from "./HotelPhotoUploader";
import { useState } from "react";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useSession } from "../../lib/SessionContext";
import { Loading, ErrorNote } from "../../components/States";
import { StatusPill } from "../../components/StatusBadge";
import { formatDate } from "../../lib/format";

const initial = {
  name: "", district: "", address: "",
  starRating: "3", lat: "", lng: "",
  ownerName: "", ownerEmail: "", ownerPhone: "",
  roomType: "Standard", price: "", capacity: "2",
  licenseNumber: "", validUntil: ""
};

export default function HotelApplications() {
  const { t } = useLanguage();
  const { user } = useSession();
  const applications = useApi("/api/hotels/my-applications");

  const [form, setForm] = useState({
    ...initial,
    ownerName: user?.name || "",
    ownerEmail: user?.email || "",
    ownerPhone: user?.phone || ""
  });

  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");

  function field(key, label, props = {}) {
    return (
      <label className="block">
        <span className="text-sm font-medium text-ink">{label}</span>
        <input
          className="input mt-2 w-full"
          value={form[key]}
          onChange={e => setForm(f => ({
            ...f, [key]: e.target.value
          }))}
          required
          {...props}
        />
      </label>
    );
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || photoBusy) return;

    setBusy(true);
    setError(null);
    setNotice("");

    try {
      const result = await api("/api/hotels", {
        method: "POST",
        body: {
          images,
          name: form.name.trim(),
          district: form.district.trim(),
          address: form.address.trim(),
          starRating: Number(form.starRating),
          location: {
            lat: Number(form.lat),
            lng: Number(form.lng)
          },
          owner: {
            name: form.ownerName.trim(),
            email: form.ownerEmail.trim(),
            phone: form.ownerPhone.trim()
          },
          roomTypes: [{
            type: form.roomType.trim(),
            pricePerNight: Number(form.price),
            capacity: Number(form.capacity)
          }],
          tradeLicense: {
            number: form.licenseNumber.trim(),
            validUntil: form.validUntil + "T00:00:00Z"
          }
        }
      });

      setNotice(
        "Application " + result.hotel.applicationId +
        " submitted successfully. Awaiting administrative review."
      );

      setForm(f => ({
        ...initial,
        ownerName: f.ownerName,
        ownerEmail: f.ownerEmail,
        ownerPhone: f.ownerPhone
      }));

      setImages([]);
      applications.reload();

    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow">{t("Property Management")}</div>
        <h2 className="page-title mt-2">{t("Hotel Applications")}</h2>
        <p className="mt-2 text-sm text-muted">
          Register a hotel and track Tourism Board approval.
        </p>
      </div>

      <form onSubmit={submit} className="panel p-6 space-y-6">
        <section>
          <h3 className="text-lg font-semibold">
            {t("Property Information")}
          </h3>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {field("name", "Hotel name")}
            {field("district", "District")}
            {field("address", "Hotel address")}
            {field("starRating", "Star rating", {
              type: "number", min: 1, max: 5, step: 1
            })}
            {field("lat", "Latitude", {
              type: "number", min: -90, max: 90, step: "any"
            })}
            {field("lng", "Longitude", {
              type: "number", min: -180, max: 180, step: "any"
            })}
          </div>
        </section>

        <section className="border-t border-line pt-5">
          <h3 className="text-lg font-semibold">
            {t("Owner and Contact")}
          </h3>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {field("ownerName", "Owner name")}
            {field("ownerEmail", "Email", { type: "email" })}
            {field("ownerPhone", "Phone", { type: "tel" })}
          </div>
        </section>

        <section className="border-t border-line pt-5">
          <h3 className="text-lg font-semibold">
            {t("Initial Room Information")}
          </h3>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {field("roomType", "Room category")}
            {field("price", "Nightly price (BDT)", {
              type: "number", min: 1, step: "any"
            })}
            {field("capacity", "Guest capacity", {
              type: "number", min: 1, step: 1
            })}
          </div>
        </section>

        <section className="border-t border-line pt-5">
          <h3 className="text-lg font-semibold">
            {t("Trade License Information")}
          </h3>

          <p className="mt-1 text-sm text-muted">
            Demo license details for manual administrative review.
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {field("licenseNumber", "Trade license number", {
              placeholder: "DEMO-TL-2026-001"
            })}
            {field("validUntil", "License expiry date", {
              type: "date"
            })}
          </div>
        </section>

        <div className="border-t border-line pt-5">
          <HotelPhotoUploader
            images={images}
            onChange={setImages}
            disabled={busy}
            onBusy={setPhotoBusy}
          />
        </div>

        <ErrorNote error={error} />

        {notice && (
          <div role="status"
            className="rounded-lg bg-brand-soft p-4 text-brand">
            {notice}
          </div>
        )}

        <button className="btn-primary px-6" disabled={busy || photoBusy}>
          {busy ? "Submitting..." : "Submit Application"}
        </button>
      </form>

      <section className="panel p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">
            {t("My Applications")}
          </h3>
          <button className="btn-secondary"
            onClick={applications.reload}>
            {t("Refresh Status")}
          </button>
        </div>

        {applications.loading && <Loading />}
        <ErrorNote error={applications.error}
          onRetry={applications.reload} />

        {!applications.loading &&
          applications.data?.hotels?.length === 0 && (
            <p className="mt-4 text-sm text-muted">
              You have not submitted any applications yet.
            </p>
        )}

        <div className="mt-4 space-y-3">
          {applications.data?.hotels?.map(h => (
            <div key={h._id}
              className="rounded-lg border border-line p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold">{h.name}</h4>
                  <p className="mt-1 text-sm text-muted">
                    {h.applicationId} · {h.district}
                  </p>
                </div>
                <StatusPill status={h.approvalStatus} />
              </div>

              <p className="mt-2 text-xs text-muted">
                Submitted: {formatDate(h.createdAt)}
              </p>

              {h.reviewedBy && (
                <p className="mt-2 text-sm">
                  Reviewed by: {h.reviewedBy}
                </p>
              )}

              {h.rejectionReason && (
                <p className="mt-2 text-sm text-rejected">
                  Reason: {h.rejectionReason}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
