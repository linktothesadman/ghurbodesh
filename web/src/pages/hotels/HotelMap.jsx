import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { taka } from "../../lib/format";

function hasCoordinates(hotel) {
  const { lat, lng } = hotel.location || {};
  return Number.isFinite(lat)
    && Number.isFinite(lng)
    && Math.abs(lat) <= 90
    && Math.abs(lng) <= 180;
}

export default function HotelMap({ hotels }) {
  const container = useRef(null);
  const navigate = useNavigate();
  const mapped = hotels.filter(hasCoordinates);

  useEffect(() => {
    if (!container.current) return;

    const map = L.map(container.current)
      .setView([23.685, 90.3563], 7);

    L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }
    ).addTo(map);

    const points = [];

    hotels.filter(hasCoordinates).forEach((hotel) => {
      const position = [
        hotel.location.lat,
        hotel.location.lng
      ];

      points.push(position);

      const popup = document.createElement("div");
      popup.style.minWidth = "190px";

      if (hotel.images?.[0]) {
        const photo = document.createElement("img");
        photo.src = hotel.images[0];
        photo.alt = hotel.name;
        photo.style.width = "100%";
        photo.style.height = "120px";
        photo.style.objectFit = "cover";
        photo.style.borderRadius = "8px";
        photo.style.marginBottom = "10px";
        photo.loading = "lazy";
        photo.addEventListener("error", () => photo.remove());
        popup.appendChild(photo);
      }

      const name = document.createElement("strong");
      name.textContent = hotel.name;
      name.style.fontSize = "15px";
      popup.appendChild(name);

      const details = document.createElement("p");
      details.textContent =
        hotel.district + " | " + hotel.starRating + " stars";
      popup.appendChild(details);

      const price = document.createElement("p");
      price.textContent = Number.isFinite(hotel.startingPrice)
        ? "From " + taka(hotel.startingPrice) + " / night"
        : "Price unavailable";
      popup.appendChild(price);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn-primary";
      button.textContent = "View Hotel";
      button.addEventListener("click", () => {
        navigate("/hotels/" + encodeURIComponent(hotel.slug));
      });
      popup.appendChild(button);

      L.marker(position, {
        title: hotel.name,
        icon: L.divIcon({
          className: "",
          html: '<span style="display:block;width:24px;height:24px;background:#087f75;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px #0005"></span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      }).addTo(map).bindPopup(popup);
    });

    if (points.length === 1) {
      map.setView(points[0], 13);
    } else if (points.length > 1) {
      map.fitBounds(points, {
        padding: [35, 35],
        maxZoom: 13
      });
    }

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });

    observer.observe(container.current);

    return () => {
      observer.disconnect();
      map.remove();
    };
  }, [hotels, navigate]);

  return (
    <section className="card overflow-hidden">
      <div className="border-b p-4">
        <h2 className="text-lg font-semibold">
          Explore hotel locations
        </h2>
        <p className="mt-1 text-sm text-muted">
          Showing {mapped.length} of {hotels.length} hotels on the map.
        </p>
        {mapped.length < hotels.length && (
          <p className="mt-1 text-sm text-muted">
            Hotels without coordinates are available in List View.
          </p>
        )}
        {mapped.length === 0 && (
          <p className="mt-1 text-sm text-muted">
            No mapped hotels match the current filters.
          </p>
        )}
      </div>

      <div
        ref={container}
        aria-label="Interactive hotel location map"
        style={{
          height: "480px",
          width: "100%",
          zIndex: 0
        }}
      />
    </section>
  );
}
