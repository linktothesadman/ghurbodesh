import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import HotelPhotoUploader from "./HotelPhotoUploader";

export default function HotelPhotoManager({ hotel, hotelName, onBusy }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const path = `/api/hotels/${encodeURIComponent(hotel)}/photos`;

  useEffect(() => {
    let active = true;

    api(path)
      .then(result => {
        if (active) {
          if (!Array.isArray(result.images)) {
            throw new Error("Invalid hotel photo response");
          }
          setImages(result.images);
          setLoaded(true);
        }
      })
      .catch(err => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [path]);

  useEffect(() => {
    onBusy?.(busy || uploading);
    return () => onBusy?.(false);
  }, [busy, uploading, onBusy]);

  async function save() {
    if (busy || uploading || loading || !loaded) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await api(path, {
        method: "PUT",
        body: { images }
      });

      setImages(result.images);
      setNotice("Hotel photos saved successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-6 space-y-4">
      <div className="rounded-lg bg-brand-soft p-3 text-sm text-brand">
        Managing hotel photos for: <strong>{hotelName}</strong>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading hotel photos...</p>
      ) : (
        <HotelPhotoUploader
          images={images}
          onChange={next => {
            setImages(next);
            setNotice("");
          }}
          disabled={busy || !loaded}
          onBusy={setUploading}
        />
      )}

      {error && (
        <p role="alert" className="text-sm text-rejected">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-lg bg-brand-soft p-3 text-sm text-brand">
          {notice}
        </p>
      )}

      <button
        type="button"
        className="btn-primary"
        disabled={busy || uploading || loading || !loaded}
        onClick={save}
      >
        {busy ? "Saving..." : "Save Hotel Photos"}
      </button>

      <p className="text-xs text-muted">
        Hotel photos are separate from individual room photos.
        Changes are applied after saving.
      </p>
    </section>
  );
}
