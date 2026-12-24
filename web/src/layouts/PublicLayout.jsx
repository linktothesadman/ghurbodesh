import LanguageToggle from "../components/LanguageToggle";
import { useLanguage } from "../lib/LanguageContext";
import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import Icon from "../components/Icon";
import { LeafMark, LeafSprig } from "../components/Leaves";
import UserMenu from "../components/UserMenu";
import AccountMenu from "../components/AccountMenu";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);
  const mainLinks = [
    { to: "/hotels", label: t("Hotels") },
    { to: "/compare", label: t("Compare"), n: items.length },
    { to: "/explore", label: t("Explore") },
    { to: "/ghurbobot", label: "GhurboBot" },
    { to: "/wishlist", label: t("Wishlist"), n: wishlist.count },
    { to: "/souvenirs", label: "TravelMart" },
    { to: "/trips", label: t("My trips") },
    { to: "/orders", label: t("My orders") },
  ];
  const otherLinks = [
    STAFF_ROLES.includes(role) && { to: "/frontdesk", label: t("Front desk") },
    (role === "hotel_manager" || role === "admin") && { to: "/manage/rooms", label: t("Hotel manager") },
    role === "admin" && { to: "/admin", label: t("Admin") },
    { to: "/demo", label: t("Demo guide") },
  ].filter(Boolean);
  const mobileLink = ({ isActive }) => `flex items-center rounded-md px-3 py-2.5 text-[15px] font-medium ${isActive ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-panel"}`;
  return (
    <div className="relative isolate min-h-full">
      <LeafSprig className="fixed -bottom-6 -left-8 -z-10 hidden w-[170px] rotate-[18deg] text-brand/[0.09] lg:block" />
      <LeafSprig className="fixed -right-6 top-24 -z-10 hidden w-[140px] -scale-x-100 rotate-[200deg] text-[#8a6d3b]/[0.08] lg:block" />
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 whitespace-nowrap px-4 xl:h-[72px]">
          <Link to="/" className="flex items-center gap-1 text-[22px] font-bold tracking-tight text-brand">GhurboDesh<LeafMark className="h-[18px] w-[18px] -translate-y-1 text-[#7a9a5a]" /></Link>
          {user && (
            <nav className="hidden items-center gap-4 xl:flex">
              {mainLinks.map((l) => <NavLink key={l.to} to={l.to} className={link}>{l.label}{count(l.n)}</NavLink>)}
            </nav>
          )}
          <div className="flex-1" />
          {user && (
            <NavLink to="/inbox" onClick={close} className="flex items-center text-ink-2 hover:text-ink" aria-label={t("Inbox")} title={t("Inbox")}>
              <Icon name="mail" size={20} />
            </NavLink>
          )}
          {user && (
            <NavLink to="/souvenirs" onClick={close} className="flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink" aria-label={t("Your bag")}>
              <Icon name="bag" size={20} />{count(cart.itemCount)}
            </NavLink>
          )}
          {!user && (
            <nav className="hidden items-center gap-3.5 text-[13px] text-muted xl:flex">
              {otherLinks.map((l) => <Link key={l.to} to={l.to} className="hover:text-ink">{l.label}</Link>)}
            </nav>
          )}
          <div className="hidden border-l border-line pl-3 xl:block"><LanguageToggle /></div>
          {user ? <div className="hidden xl:block"><AccountMenu links={otherLinks} /></div> : <Link to="/login" className="btn-primary h-9 px-4">{t("Sign in")}</Link>}
          <button type="button" onClick={() => setMenuOpen((o) => !o)} className="-mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-panel xl:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>
            <Icon name={menuOpen ? "x" : "menu"} size={22} />
          </button>
        </div>
        {menuOpen && (
          <div className="max-h-[calc(100dvh-64px)] overflow-y-auto border-t border-line bg-surface px-4 pb-5 pt-3 xl:hidden">
            {user && (
              <nav className="grid grid-cols-2 gap-1">
                {mainLinks.map((l) => <NavLink key={l.to} to={l.to} onClick={close} className={mobileLink}>{l.label}{count(l.n)}</NavLink>)}
              </nav>
            )}
            <nav className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line px-3 pt-3 text-[13px] text-muted">
              {otherLinks.map((l) => <Link key={l.to} to={l.to} onClick={close} className="hover:text-ink">{l.label}</Link>)}
            </nav>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line px-1 pt-4">
              <LanguageToggle />
              {user && <UserMenu showName />}
            </div>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 sm:py-8"><Outlet /></main>
    </div>
  );
}
