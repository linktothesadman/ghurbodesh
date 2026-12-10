import { Link, NavLink, Outlet } from "react-router-dom";
import Icon from "../components/Icon";
import { useCompare } from "../lib/CompareContext";
import { useSession } from "../lib/SessionContext";
import { useWishlist } from "../lib/WishlistContext";

// Traveller-facing pages: top navigation instead of the staff sidebar
export default function PublicLayout() {
  const { items } = useCompare();
  const { users, user, userId, switchUser, cart } = useSession();
  const wishlist = useWishlist();
  const link = ({ isActive }) => `text-sm font-medium ${isActive ? "text-brand" : "text-ink-2 hover:text-ink"}`;
  const count = (n) => (n ? <span className="ml-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[11px] text-white">{n}</span> : null);
  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center gap-5 px-6 whitespace-nowrap">
          <Link to="/" className="text-[22px] font-bold tracking-tight text-brand">GhurboDesh</Link>
          <nav className="flex items-center gap-4">
            <NavLink to="/hotels" className={link}>Hotels</NavLink>
            <NavLink to="/compare" className={link}>Compare{count(items.length)}</NavLink>
            <NavLink to="/explore" className={link}>Explore</NavLink>
            <NavLink to="/wishlist" className={link}>Wishlist{count(wishlist.count)}</NavLink>
            <NavLink to="/souvenirs" className={link}>Souvenirs</NavLink>
            <NavLink to="/trips" className={link}>My trips</NavLink>
          </nav>
          <div className="flex-1" />
          <NavLink to="/souvenirs" className="flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink" aria-label="Your bag">
            <Icon name="bag" size={20} />{count(cart.itemCount)}
          </NavLink>
          <label className="flex items-center gap-2 text-[13px] text-muted" title="Demo account (until login is added)">
            <Icon name="user" size={16} />
            <select className="max-w-[120px] bg-transparent font-medium text-ink outline-none" value={user?._id || userId}
              onChange={(e) => switchUser(e.target.value)} aria-label="Signed in as">
              {!user && <option value={userId}>{userId}</option>}
              {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
            </select>
          </label>
          <nav className="flex items-center gap-3.5 border-l border-line pl-4 text-[13px] text-muted">
            <Link to="/frontdesk" className="hover:text-ink">Front desk</Link>
            <Link to="/manage/rooms" className="hover:text-ink">Hotel manager</Link>
            <Link to="/admin" className="hover:text-ink">Admin</Link>
            <Link to="/demo" className="hover:text-ink">Demo guide</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-6 py-8"><Outlet /></main>
    </div>
  );
}
