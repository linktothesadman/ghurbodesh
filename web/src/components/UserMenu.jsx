import { Link, useNavigate } from "react-router-dom";
import { useLanguage } from "../lib/LanguageContext";
import Icon from "./Icon";
import { ROLE_LABELS, useSession } from "../lib/SessionContext";

const STAFF_ROLE_LABELS = { agent: "Front Desk Agent", supervisor: "Front Desk Supervisor", housekeeping: "Housekeeping", cashier: "Accounts / Cashier" };

// Signed-in person with change-password and sign-out buttons
export default function UserMenu({ compact = false }) {
  const { t } = useLanguage();
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3">
      <div className={compact ? "max-w-[140px] leading-tight" : "w-[150px] leading-tight"}>
        <div className="truncate text-[13px] font-semibold text-ink">{user.name}</div>
        <div className="truncate text-[11px] text-muted">{t(STAFF_ROLE_LABELS[user.staffRole] || ROLE_LABELS[user.role] || user.role)}</div>
      </div>
      <Link to="/account/password" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-panel hover:text-ink" title={t("Change password")} aria-label="Change password">
        <Icon name="lock" size={18} />
      </Link>
      <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-panel hover:text-ink" title={t("Sign out")} aria-label="Sign out"
        onClick={() => { signOut(); navigate("/login", { replace: true }); }}>
        <Icon name="logout" size={18} />
      </button>
    </div>
  );
}
