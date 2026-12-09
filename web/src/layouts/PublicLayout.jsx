import { Link, NavLink, Outlet } from "react-router-dom";
import { useCompare } from "../lib/CompareContext";

// Traveller-facing pages: top navigation instead of the staff sidebar
export default function PublicLayout() {
  const { items } = useCompare();
  const link = ({ isActive }) => `text-sm font-medium ${isActive ? "text-brand" : "text-ink-2 hover:text-ink"}`;
  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-8 px-6">
          <Link to="/" className="text-[22px] font-bold tracking-tight text-brand">GhurboDesh</Link>
          <nav className="flex items-center gap-6">
            <NavLink to="/hotels" className={link}>Hotels</NavLink>
            <NavLink to="/compare" className={link}>
              Compare{items.length ? <span className="ml-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[11px] text-white">{items.length}</span> : null}
            </NavLink>
          </nav>
          <div className="flex-1" />
          <nav className="flex items-center gap-5 text-[13px] text-muted">
            <Link to="/frontdesk" className="hover:text-ink">Front desk</Link>
            <Link to="/admin" className="hover:text-ink">Admin portal</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-6 py-8"><Outlet /></main>
    </div>
  );
}
