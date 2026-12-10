import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../api';
import ItemCard from '../components/ItemCard';

export default function Explore() {
  const [q, setQ] = useState('');
  const [hotels, setHotels] = useState([]);
  const [sites, setSites] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = q ? `?q=${encodeURIComponent(q)}` : '';
      Promise.all([api(`/api/explore/hotels${qs}`), api(`/api/explore/sites${qs}`)])
        .then(([h, s]) => { setHotels(h); setSites(s); setError(''); })
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <div className="eyebrow">DISCOVER</div>
      <h1 className="mt-1 text-2xl font-semibold">Explore Bangladesh</h1>
      <p className="mt-1 text-xs text-gray-500">Tap the heart to save hotels and heritage sites to your wishlist.</p>

      <div className="relative mt-6 max-w-md">
        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or district"
          className="w-full rounded-md border border-line bg-surface py-2.5 pl-10 pr-3 text-xs outline-none focus:border-brand" />
      </div>
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      <h2 className="mt-8 text-base font-semibold">Verified hotels</h2>
      <div className="mt-3 grid grid-cols-3 gap-4">
        {hotels.map((h) => (
          <ItemCard key={h.id} type="hotel" id={h.id} name={h.hotel_name} district={h.location}
            images={h.images} price={h.price_from} rating={h.rating} />
        ))}
      </div>
      {hotels.length === 0 && <p className="mt-3 text-sm text-gray-500">No hotels match your search.</p>}

      <h2 className="mt-10 text-base font-semibold">Heritage sites</h2>
      <div className="mt-3 grid grid-cols-3 gap-4">
        {sites.map((s) => (
          <ItemCard key={s.id} type="site" id={s.id} name={s.name} district={s.district}
            category={s.category} description={s.description} />
        ))}
      </div>
      {sites.length === 0 && <p className="mt-3 text-sm text-gray-500">No heritage sites match your search.</p>}
    </div>
  );
}
