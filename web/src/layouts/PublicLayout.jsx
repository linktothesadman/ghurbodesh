import LanguageToggle from "../components/LanguageToggle";
import { useLanguage } from "../lib/LanguageContext";
import { Link, NavLink, Outlet } from "react-router-dom";
import Icon from "../components/Icon";
import UserMenu from "../components/UserMenu";
import { useCompare } from "../lib/CompareContext";
import { STAFF_ROLES, useSession } from "../lib/SessionContext";
import { useWishlist } from "../lib/WishlistContext";

// Traveller-facing pages: top navigation instead of the staff sidebar
export default function PublicLayout() {
  const { t } = useLanguage();
  const { items } = useCompare();
  const { user, cart } = useSession();
  const wishlist = useWishlist();
  const link = ({ isActive }) => `text-sm font-medium ${isActive ? "text-brand" : "text-ink-2 hover:text-ink"}`;
  const count = (n) => (n ? <span className="ml-1.5 rounded-full bg-brand px-1.5 py-0.5 text-[11px] text-white">{n}</span> : null);
  const role = user?.role;
  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center gap-3 whitespace-nowrap overflow-x-auto px-4">
          <Link to="/" className="text-[22px] font-bold tracking-tight text-brand">GhurboDesh</Link>
          {user && (
            <nav className="flex items-center gap-4">
              <NavLink to="/hotels" className={link}>{t("Hotels")}</NavLink>
              <NavLink to="/compare" className={link}>{t("Compare")}{count(items.length)}</NavLink>
              <NavLink to="/explore" className={link}>{t("Explore")}</NavLink>
              <NavLink to="/ghurbobot" className={link}>GhurboBot</NavLink>
              <NavLink to="/wishlist" className={link}>{t("Wishlist")}{count(wishlist.count)}</NavLink>
              <NavLink to="/souvenirs" className={link}>TravelMart</NavLink>
              <NavLink to="/trips" className={link}>{t("My trips")}</NavLink>
              <NavLink to="/orders" className={link}>{t("My orders")}</NavLink>
            </nav>
          )}
          <div className="flex-1" />
          {user && (
            <NavLink to="/inbox" className="flex items-center text-ink-2 hover:text-ink" aria-label={t("Inbox")} title={t("Inbox")}>
              <Icon name="mail" size={20} />
            </NavLink>
          )}
          {user && (
            <NavLink to="/souvenirs" className="flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink" aria-label={t("Your bag")}>
              <Icon name="bag" size={20} />{count(cart.itemCount)}
            </NavLink>
          )}
          <nav className="flex items-center gap-3.5 border-l border-line pl-4 text-[13px] text-muted">
            {STAFF_ROLES.includes(role) && <Link to="/frontdesk" className="hover:text-ink">{t("Front desk")}</Link>}
            {(role === "hotel_manager" || role === "admin") && <Link to="/manage/rooms" className="hover:text-ink">{t("Hotel manager")}</Link>}
            {role === "admin" && <Link to="/admin" className="hover:text-ink">{t("Admin")}</Link>}
            <Link to="/demo" className="hover:text-ink">{t("Demo guide")}</Link>
          </nav>
          <LanguageToggle />
          {user ? <UserMenu compact /> : <Link to="/login" className="btn-primary h-9 px-4">{t("Sign in")}</Link>}
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-6 py-8"><Outlet /></main>
    </div>
  );
}
