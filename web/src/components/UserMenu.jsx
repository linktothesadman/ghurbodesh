import { useLanguage } from "../lib/LanguageContext";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { ROLE_LABELS, useSession } from "../lib/SessionContext";

// Signed-in person with a sign-out button
export default function UserMenu({ compact = false }) {
  const { t } = useLanguage();
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3">
      <div className={compact ? "max-w-[140px] leading-tight" : "w-[150px] leading-tight"}>
        <div className="truncate text-[13px] font-semibold text-ink">{user.name}</div>
        <div className="truncate text-[11px] text-muted">{t(ROLE_LABELS[user.role] || user.role)}</div>
      </div>
      <button type="button" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-panel hover:text-ink" title={t("Sign out")} aria-label={t("Sign out")}
        onClick={() => { signOut(); navigate("/login", { replace: true }); }}>
        <Icon name="logout" size={18} />
      </button>
    </div>
  );
}
