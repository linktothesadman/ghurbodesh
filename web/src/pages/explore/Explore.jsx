import { useLanguage } from "../../lib/LanguageContext";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import PlaceCard from "../../components/PlaceCard";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { qs } from "../../lib/api";
import { useWishlist } from "../../lib/WishlistContext";

const matches = (h, q) => !q || `${h.name} ${h.district}`.toLowerCase().includes(q.toLowerCase());

// Explore: verified hotels and heritage sites, each with a heart to save it to the wishlist
export default function Explore() {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 250); return () => clearTimeout(t); }, [search]);

  const hotels = useApi("/api/hotels?sort=rating");
  const sites = useApi(`/api/sites${qs({ q })}`);
  const wishlist = useWishlist();

  const hotelCards = (hotels.data?.hotels || []).filter((h) => matches(h, q)).map((h) => ({
    itemType: "hotel", itemId: h._id, slug: h.slug, name: h.name, district: h.district, startingPrice: h.startingPrice,
    guestRating: h.guestRating, image: h.images?.[0],
  }));
  const siteCards = (sites.data?.sites || []).map((s) => ({
    itemType: "site", itemId: s._id, slug: s.slug, name: s.name, district: s.district, category: s.category, description: s.description, image: s.imageUrl,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{t("Discover")}</div>
          <h1 className="page-title mt-1">{t("Explore Bangladesh")}</h1>
          <p className="mt-1 text-[15px] text-muted">Tap the heart to save hotels and heritage sites, then plan your trip by district.</p>
        </div>
        <Link to="/wishlist" className="btn-secondary"><Icon name="heart" size={16} /> My wishlist ({wishlist.count})</Link>
      </div>

      <label className="relative block max-w-md">
        <Icon name="search" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search by name or district")} aria-label="Search places" />
      </label>
      <ErrorNote error={wishlist.error} />

      <section>
        <h2 className="mb-3 text-lg font-semibold text-ink">{t("Verified hotels")}</h2>
        {hotels.loading && !hotels.data ? <Loading /> : <ErrorNote error={hotels.error} onRetry={hotels.reload} />}
        {hotels.data && (hotelCards.length
          ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{hotelCards.map((p) => <PlaceCard key={p.itemId} place={p} />)}</div>
          : <p className="text-sm text-muted">No hotels match your search.</p>)}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-ink">{t("Heritage sites")}</h2>
        {sites.loading && !sites.data ? <Loading /> : <ErrorNote error={sites.error} onRetry={sites.reload} />}
        {sites.data && (siteCards.length
          ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{siteCards.map((p) => <PlaceCard key={p.itemId} place={p} />)}</div>
          : <p className="text-sm text-muted">No heritage sites match your search.</p>)}
      </section>
    </div>
  );
}
