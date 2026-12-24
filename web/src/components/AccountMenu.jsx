import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLanguage } from "../lib/LanguageContext";
import { ROLE_LABELS, useSession } from "../lib/SessionContext";
import Icon from "./Icon";

const STAFF_ROLE_LABELS = { agent: "Front Desk Agent", supervisor: "Front Desk Supervisor", housekeeping: "Housekeeping", cashier: "Accounts / Cashier" };

// Round button with the person's initials; opens a small menu with the other tools, password and sign out.
// Keeps the traveller top bar short enough to fit on one line.
export default function AccountMenu({ links = [] }) {
  const { t } = useLanguage();
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!user) return null;
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const role = t(STAFF_ROLE_LABELS[user.staffRole] || ROLE_LABELS[user.role] || user.role);
  const item = "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] text-ink-2 hover:bg-panel hover:text-ink";

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} title={`${user.name} · ${role}`}
        className="flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-1.5 text-ink-2 hover:bg-panel">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand ring-1 ring-brand/15">{initials}</span>
        <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"
          className={`transition-transform ${open ? "rotate-180" : ""}`}><path d="M5 8l5 5 5-5" /></svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-30 w-60 rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-[0_12px_32px_-12px_rgba(43,38,32,0.25)]">
          <div className="px-3 pb-2.5 pt-2">
            <div className="truncate text-[13px] font-semibold text-ink">{user.name}</div>
            <div className="truncate text-[11px] text-muted">{role}</div>
          </div>
          {links.length > 0 && (
            <div className="border-t border-line py-1">
              {links.map((l) => (
                <Link key={l.to} to={l.to} role="menuitem" className={item} onClick={() => setOpen(false)}>{l.label}</Link>
              ))}
            </div>
          )}
          <div className="border-t border-line pt-1">
            <Link to="/account/password" role="menuitem" className={item} onClick={() => setOpen(false)}><Icon name="lock" size={16} />{t("Change password")}</Link>
            <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); signOut(); navigate("/login", { replace: true }); }}>
              <Icon name="logout" size={16} />{t("Sign out")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
