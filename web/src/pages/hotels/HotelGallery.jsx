import { useEffect, useState } from "react";

export default function HotelGallery({ hotel }) {
  const images = hotel.images || [];
  const [active, setActive] = useState(null);

  useEffect(() => {
    if (active === null) return;

    function handleKey(event) {
      if (event.key === "Escape") setActive(null);
      if (event.key === "ArrowRight") {
        setActive(i => (i + 1) % images.length);
      }
      if (event.key === "ArrowLeft") {
        setActive(i => (i - 1 + images.length) % images.length);
      }
    }

    window.addEventListener("keydown", handleKey);

    return () => window.removeEventListener("keydown", handleKey);
  }, [active, images.length]);

  if (!images.length) return null;

  return (
    <section className="card overflow-hidden p-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">
          Hotel Photos
        </h2>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setActive(0)}
        >
          View All Photos ({images.length})
        </button>
      </div>

      <div className={`grid gap-2 ${
        images.length > 1 ? "md:grid-cols-2" : ""
      }`}>
        <button
          type="button"
          className="overflow-hidden rounded-lg bg-panel"
          onClick={() => setActive(0)}
        >
          <img
            src={images[0]}
            alt={`${hotel.name} cover photo`}
            className="h-72 w-full object-cover md:h-96"
          />
        </button>

        {images.length > 1 && (
          <div className={`grid gap-2 ${
            images.length > 2 ? "grid-cols-2" : "grid-cols-1"
          }`}>
            {images.slice(1, 5).map((src, index) => (
              <button
                type="button"
                key={src}
                className="overflow-hidden rounded-lg bg-panel"
                onClick={() => setActive(index + 1)}
              >
                <img
                  src={src}
                  alt={`${hotel.name} photo ${index + 2}`}
                  className="h-full max-h-96 min-h-32 w-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {active !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hotel photo viewer"
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/95 p-5 text-white"
          onClick={() => setActive(null)}
        >
          <div
            className="flex w-full max-w-5xl items-center justify-between pb-4"
            onClick={e => e.stopPropagation()}
          >
            <span>{hotel.name}</span>
            <button
              type="button"
              className="rounded-lg border border-white/40 px-4 py-2"
              onClick={() => setActive(null)}
              autoFocus
            >
              Close
            </button>
          </div>

          <img
            src={images[active]}
            alt={`${hotel.name} photo ${active + 1}`}
            className="max-h-[70vh] max-w-full rounded-lg object-contain"
            onClick={e => e.stopPropagation()}
          />

          <div
            className="mt-5 flex items-center gap-5"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={images.length < 2}
              className="rounded-lg border border-white/40 px-4 py-2"
              onClick={() => setActive(
                (active - 1 + images.length) % images.length
              )}
            >
              Previous
            </button>

            <span>{active + 1} / {images.length}</span>

            <button
              type="button"
              disabled={images.length < 2}
              className="rounded-lg border border-white/40 px-4 py-2"
              onClick={() => setActive(
                (active + 1) % images.length
              )}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
