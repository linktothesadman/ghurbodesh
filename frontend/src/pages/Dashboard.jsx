import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, FileText, XCircle } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import HotelTable from '../components/HotelTable';

function Stat({ label, value, caption, icon: Icon, tone = 'text-gray-500' }) {
  return (
    <div className="card !p-4">
      <div className="flex items-center justify-between text-xs text-gray-500">
        {label} <Icon size={15} className={tone} />
      </div>
      <div className="mt-3 text-3xl font-semibold">{value ?? '–'}</div>
      <div className="mt-2 text-[11px] text-gray-500">{caption}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState({ items: [], total: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/api/dashboard/stats'), api('/api/hotels?page_size=6')])
      .then(([s, r]) => { setStats(s); setRecent(r); })
      .catch((e) => setError(e.message));
  }, []);

  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="max-w-[1000px]">
      <div className="eyebrow">OVERVIEW</div>
      <div className="flex items-start justify-between">
        <div>
          <h1 className="mt-1 text-2xl font-semibold">Dashboard</h1>
          <p className="mt-1 text-xs text-gray-500">Welcome back, {user.name.split(' ')[0]}. Here's your hotel application overview.</p>
        </div>
        <span className="mt-2 text-xs text-gray-500">{today}</span>
      </div>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      <div className="mt-6 grid grid-cols-4 gap-4">
        <Stat label="Total Hotels" value={stats?.total_hotels} caption="All applications" icon={Building2} />
        <Stat label="Pending" value={stats?.pending} caption="Awaiting your review" icon={FileText} />
        <Stat label="Verified" value={stats?.verified} caption="Approved hotel partners" icon={CheckCircle2} tone="text-brand" />
        <Stat label="Rejected" value={stats?.rejected} caption="Not approved" icon={XCircle} />
      </div>

      <div className="mt-8 flex items-end justify-between">
        <div>
          <h2 className="text-base font-semibold">Recent applications</h2>
          <p className="mt-1 text-xs text-gray-500">The latest hotels joining GhurboDesh.</p>
        </div>
        <button className="btn-outline" onClick={() => navigate('/admin/applications')}>View all applications</button>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-line">
        <HotelTable hotels={recent.items} />
        <div className="flex justify-between border-t border-line px-5 py-3 text-xs text-gray-500">
          <span>Showing {recent.items.length} of {recent.total} hotels</span>
          <span>Page 1</span>
        </div>
      </div>
    </div>
  );
}
