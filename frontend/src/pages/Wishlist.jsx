import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import ItemCard from '../components/ItemCard';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'hotel', label: 'Hotels' },
  { key: 'site', label: 'Heritage sites' },
];

export default function Wishlist() {
  const { items, loading } = useWishlist();
  const [tab, setTab] = useState('all');

  const shown = items.filter((i) => tab === 'all' || i.item_type === tab);

  // Destination planner: group saved places by district
  const byDistrict = shown.reduce((acc, i) => {
    (acc[i.district] ||= []).push(i);
    return acc;
  }, {});
  const districts = Object.keys(byDistrict).sort();

  return (
    <div>
      <div className="eyebrow">TRIP PLANNING</div>
      <h1 className="mt-1 text-2xl font-semibold">My Wishlist &amp; Destination Planner</h1>
      <p className="mt-1 text-xs text-gray-500">
        {items.length} saved {items.length === 1 ? 'place' : 'places'} across {new Set(items.map((i) => i.district)).size} districts.
      </p>

      <div className="mt-5 flex gap-2">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1.5 text-xs ${tab === t.key ? 'bg-brand text-white' : 'border border-line text-gray-600 hover:bg-surface'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {!loading && shown.length === 0 && (
        <div className="mt-10 flex flex-col items-center rounded-lg border border-dashed border-line py-14 text-center">
          <Heart size={28} className="text-gray-400" />
          <p className="mt-3 text-sm font-medium">Nothing saved here yet</p>
          <p className="mt-1 text-xs text-gray-500">Tap the heart on any hotel or heritage site to plan your trip.</p>
          <Link to="/explore" className="btn-primary mt-4">Explore places</Link>
        </div>
      )}

      {districts.map((d) => (
        <section key={d} className="mt-8">
          <h2 className="text-sm font-semibold">{d} <span className="font-normal text-gray-500">· {byDistrict[d].length}</span></h2>
          <div className="mt-3 grid grid-cols-3 gap-4">
            {byDistrict[d].map((i) => (
              <ItemCard key={`${i.item_type}:${i.item_id}`} type={i.item_type} id={i.item_id} name={i.name}
                district={i.district} images={i.images} price={i.price_from} rating={i.rating}
                category={i.category} description={i.description} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
