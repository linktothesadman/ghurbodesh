import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { getToken } from "../../lib/api";

export default function HotelPhotoUploader({
  images, onChange, disabled, onBusy
}) {
  const { t } = useLanguage();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    setError("");

    if (images.length + files.length > 10) {
      setError("Maximum 10 hotel photos allowed.");
      return;
    }

    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError("Choose JPEG, PNG or WebP photos.");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError("Each photo must be smaller than 5 MB.");
        return;
      }
    }

    setUploading(true);
    onBusy?.(true);
    const next = [...images];

    try {
      for (const file of files) {
        const data = new FormData();
        data.append("image", file);

        const response = await fetch("/api/hotels/images", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${getToken()}`
          },
          body: data
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Upload failed");
        }

        next.push(result.imageUrl);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      onChange(next);
      setUploading(false);
      onBusy?.(false);
    }
  }

  const locked = disabled || uploading;

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">{t("Hotel Photos")}</h3>
        <p className="mt-1 text-sm text-muted">
          Upload your hotel exterior, lobby, restaurant,
          swimming pool and other property facilities.
        </p>
      </div>

      <div className="rounded-lg border border-dashed border-line p-5">
        <label className="btn-secondary inline-flex cursor-pointer">
          {uploading ? "Uploading photos..." : "Upload Hotel Photos"}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={locked || images.length >= 10}
            onChange={upload}
          />
        </label>

        <p className="mt-3 text-xs text-muted">
          JPEG, PNG or WebP. Maximum 5 MB each.
          {" "}{images.length}/10 photos.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-rejected">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {images.map((src, index) => (
          <div key={src} className="overflow-hidden rounded-lg border border-line">
            <img
              src={src}
              alt={`Hotel photo ${index + 1}`}
              className="h-32 w-full object-cover"
            />
            <div className="space-y-2 p-2">
              <p className="text-xs font-medium">
                {index === 0 ? "Cover photo" : `Photo ${index + 1}`}
              </p>

              {index !== 0 && (
                <button
                  type="button"
                  disabled={locked}
                  className="text-xs text-brand"
                  onClick={() => onChange([
                    src, ...images.filter((_, i) => i !== index)
                  ])}
                >
                  Make cover
                </button>
              )}

              <button
                type="button"
                disabled={locked}
                className="block text-xs text-rejected"
                onClick={() => onChange(
                  images.filter((_, i) => i !== index)
                )}
              >
                Remove photo
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
