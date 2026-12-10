import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, LayoutGrid, FileText, Search, XCircle } from 'lucide-react';
import { api } from '../api';
import Logo from './Logo';
import UserMenu from './UserMenu';

const navItem = ({ isActive }) =>
  `flex items-center gap-3 rounded-md px-3 py-2.5 text-xs transition ${
    isActive ? 'bg-brand-light font-medium text-brand' : 'text-gray-600 hover:bg-white'
  }`;

export default function AdminLayout() {
  const [pending, setPending] = useState(null);
  const [term, setTerm] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  // refresh the sidebar badge whenever the page changes (e.g. after approve/reject)
  useEffect(() => {
    api('/api/dashboard/stats').then((s) => setPending(s.pending)).catch(() => {});
  }, [location.pathname]);

  function onSearch(e) {
    e.preventDefault();
    if (term.trim()) navigate(`/admin/search?q=${encodeURIComponent(term.trim())}`);
  }

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-[216px] shrink-0 flex-col border-r border-line bg-[#F8F9F9] px-3 py-6">
        <div className="px-3"><Logo /></div>
        <div className="mb-2 mt-8 px-3 text-[10px] tracking-wider text-gray-500">WORKSPACE</div>
        <nav className="space-y-1">
          <NavLink to="/admin" end className={navItem}><LayoutGrid size={15} /> Dashboard</NavLink>
          <NavLink to="/admin/applications" className={navItem}>
            <FileText size={15} /> <span className="flex-1">Hotel Applications</span>
            {pending > 0 && (
              <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-brand">{pending}</span>
            )}
          </NavLink>
          <NavLink to="/admin/verified" className={navItem}><CheckCircle2 size={15} /> Verified Hotels</NavLink>
          <NavLink to="/admin/rejected" className={navItem}><XCircle size={15} /> Rejected Hotels</NavLink>
        </nav>
        <div className="mt-auto border-t border-line px-3 pt-4">
          <div className="text-[11px] font-medium">GhurboDesh Admin</div>
          <div className="text-[10px] text-gray-500">Hotel partner management</div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-line px-8">
          <div className="text-[13px] font-medium">Hotel Approval Portal</div>
          <div className="flex items-center gap-5">
            <form onSubmit={onSearch} className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search hotels or applications"
                className="w-64 rounded-md border border-line bg-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-brand"
              />
            </form>
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 px-8 py-7"><Outlet /></main>
      </div>
    </div>
  );
}
