import { Link, NavLink, Outlet } from 'react-router-dom';
import { Compass, Heart } from 'lucide-react';
import Logo from './Logo';
import UserMenu from './UserMenu';
import { useWishlist } from '../context/WishlistContext';

const link = ({ isActive }) =>
  `flex items-center gap-2 rounded-md px-3 py-2 text-xs ${isActive ? 'bg-brand-light font-medium text-brand' : 'text-gray-600 hover:bg-surface'}`;

export default function TravelerLayout() {
  const { count } = useWishlist();
  return (
    <div className="min-h-screen">
      <header className="flex h-14 items-center justify-between border-b border-line px-8">
        <div className="flex items-center gap-10">
          <Link to="/explore"><Logo subtitle={null} /></Link>
          <nav className="flex gap-1">
            <NavLink to="/explore" className={link}><Compass size={14} /> Explore</NavLink>
            <NavLink to="/wishlist" className={link}>
              <Heart size={14} /> My Wishlist
              {count > 0 && <span className="rounded bg-white px-1.5 text-[10px] text-brand">{count}</span>}
            </NavLink>
          </nav>
        </div>
        <UserMenu />
      </header>
      <main className="mx-auto max-w-[1100px] px-8 py-8"><Outlet /></main>
    </div>
  );
}
