import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../api';
import HotelTable from '../components/HotelTable';
import Pagination from '../components/Pagination';

const CONFIG = {
  pending: { eyebrow: 'HOTEL MANAGEMENT', title: 'Pending applications', status: 'Pending',
             sub: 'Review new hotel applications and verify their information.', pill: (n) => `${n} pending`, action: 'View Details' },
  verified: { eyebrow: 'HOTEL MANAGEMENT', title: 'Verified hotels', status: 'Verified',
              sub: 'Hotels approved as GhurboDesh partners.', pill: (n) => `${n} verified`, action: 'View Details' },
  rejected: { eyebrow: 'HOTEL MANAGEMENT', title: 'Rejected hotels', status: 'Rejected',
              sub: 'Applications that were not approved, with the reason given.', pill: (n) => `${n} rejected`, action: 'View Details' },
  search: { eyebrow: 'SEARCH', title: 'Search results', status: null,
            sub: 'Hotels and applications matching your search.', pill: (n) => `${n} found`, action: 'View Details' },
};

export default function HotelList({ mode }) {
  const cfg = CONFIG[mode];
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const flash = useLocation().state?.flash;
  const [showFlash, setShowFlash] = useState(Boolean(flash));

  useEffect(() => { setPage(1); }, [mode, q]);
  useEffect(() => {
    if (!showFlash) return;
    const t = setTimeout(() => setShowFlash(false), 4000);
    return () => clearTimeout(t);
  }, [showFlash]);

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ page, page_size: 6 });
      if (cfg.status) qs.set('status', cfg.status);
      if (q) qs.set('q', q);
      setLoading(true);
      api(`/api/hotels?${qs}`)
        .then((d) => { setData(d); setError(''); })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [mode, q, page, cfg.status]);

  return (
    <div className="max-w-[1000px]">
      <div className="eyebrow">{cfg.eyebrow}</div>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="mt-1 text-2xl font-semibold">{cfg.title}</h1>
          <p className="mt-1 text-xs text-gray-500">{cfg.sub}</p>
        </div>
        <span className="mt-2 rounded-md border border-line bg-surface px-3 py-1.5 text-[11px] text-gray-500">
          {cfg.pill(data.total)}
        </span>
      </div>

      {showFlash && (
        <div className="mt-4 rounded-md bg-brand-light px-4 py-2.5 text-xs font-medium text-brand">{flash}</div>
      )}

      <div className="relative mt-6">
        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={q}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="Search by hotel name, owner or location"
          className="w-full rounded-md border border-line bg-surface py-2.5 pl-10 pr-3 text-xs outline-none focus:border-brand"
        />
      </div>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      <div className="mt-5 overflow-hidden rounded-lg border border-line">
        {data.items.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-gray-500">
            {loading ? 'Loading…' : 'No hotels found.'}
          </p>
        ) : (
          <HotelTable hotels={data.items} showSubmitted showReason={mode === 'rejected'} actionLabel={cfg.action} />
        )}
        <div className="border-t border-line">
          <Pagination page={page} pages={data.pages} total={data.total} shown={data.items.length} onPage={setPage} />
        </div>
      </div>
    </div>
  );
}
