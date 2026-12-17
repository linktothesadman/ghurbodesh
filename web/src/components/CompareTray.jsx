import { useLanguage } from "../lib/LanguageContext";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { MAX_COMPARE, useCompare } from "../lib/CompareContext";

// Bar fixed to the bottom of the hotel list showing what is picked for comparison
export default function CompareTray() {
  const { t } = useLanguage();
  const { items, remove, clear } = useCompare();
  const navigate = useNavigate();
  if (!items.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface shadow-[0_-8px_24px_rgba(16,24,40,0.08)]">
      <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-6 py-4">
        <div className="text-sm font-semibold text-ink">{t("Compare")} ({items.length}/{MAX_COMPARE})</div>
        <div className="flex flex-1 flex-wrap gap-2">
          {items.map((h) => (
            <span key={h._id} className="inline-flex items-center gap-2 rounded-full border border-line bg-page py-1 pl-3 pr-1.5 text-[13px] text-ink-2">
              {h.name}
              <button onClick={() => remove(h._id)} className="grid h-5 w-5 place-items-center rounded-full hover:bg-line" aria-label={`Remove ${h.name}`}>
                <Icon name="x" size={12} />
              </button>
            </span>
          ))}
        </div>
        <button className="btn-secondary" onClick={clear}>{t("Clear")}</button>
        <button className="btn-primary" disabled={items.length < 2}
          onClick={() => navigate(`/compare?ids=${items.map((h) => h._id).join(",")}`)}>
          {items.length < 2 ? t("Pick one more") : t("Compare now")}
        </button>
      </div>
    </div>
  );
}
