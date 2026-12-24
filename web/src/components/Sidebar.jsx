import { useLanguage } from "../lib/LanguageContext";
import { NavLink } from "react-router-dom";
import Icon from "./Icon";
import FigmaIcon from "./FigmaIcon";
import { LeafMark, LeafSprig } from "./Leaves";

const FIGMA_ICONS = ["dashboard", "applications", "verified", "rejected"];

// Left navigation (240px), as in the Figma "Sidebar" frame
export default function Sidebar({ subtitle, sections, footer, open = false, onClose }) {
  const { t } = useLanguage();
  return (
    <>
    {open && <div className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={onClose} aria-hidden="true" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-panel transition-transform lg:z-20 lg:translate-x-0 ${open ? "translate-x-0 shadow-xl" : "-translate-x-full"}`}>
      <div className="flex items-start px-6 pt-7">
        <div className="flex-1">
          <div className="flex items-center gap-1 text-[23px] font-bold leading-[35px] text-brand">GhurboDesh<LeafMark className="h-[18px] w-[18px] -translate-y-1 text-[#7a9a5a]" /></div>
          <div className="mt-[3px] text-[10px] font-medium leading-[15px] text-muted">{t(subtitle)}</div>
        </div>
        <button type="button" onClick={onClose} className="-mr-2 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-line-soft hover:text-ink lg:hidden" aria-label="Close menu">
          <Icon name="x" size={18} />
        </button>
      </div>

      <nav className="mt-[51px] flex-1 space-y-6 overflow-y-auto px-4">
        {sections.map((section) => (
          <div key={section.title}>
            <div className="px-2 pb-[13px] text-[10px] font-semibold uppercase leading-[15px] text-muted">{t(section.title)}</div>
            <div className="space-y-2">
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} onClick={onClose}
                  className={({ isActive }) =>
                    `flex h-11 items-center gap-3 rounded-[6px] px-3.5 text-[13px] leading-5 transition-colors ${
                      isActive ? "bg-brand-soft font-semibold text-brand" : "font-medium text-muted hover:bg-line-soft hover:text-ink"
                    }`}>
                  {FIGMA_ICONS.includes(item.icon) ? <FigmaIcon name={item.icon} /> : <Icon name={item.icon} className="shrink-0" />}
                  <span className="flex-1">{t(item.label)}</span>
                  {item.badge ? (
                    <span className="rounded-[4px] bg-line-soft px-1.5 text-[11px] font-semibold leading-5 text-brand">{item.badge}</span>
                  ) : null}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <LeafSprig className="pointer-events-none absolute -right-5 bottom-16 w-[96px] rotate-[-14deg] text-brand/[0.1]" />
      {footer && (
        <div className="relative mx-6 border-t border-line pb-[45px] pt-[21px]">
          <div className="text-xs font-medium leading-[18px] text-ink">{t(footer.title)}</div>
          <div className="mt-1 text-[11px] leading-[17px] text-muted">{t(footer.subtitle)}</div>
        </div>
      )}
    </aside>
    </>
  );
}
