import { NavLink } from "react-router-dom";
import Icon from "./Icon";

// Left navigation (240px), as in the Figma "Sidebar" frame
export default function Sidebar({ subtitle, sections, footer }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-60 flex-col border-r border-line bg-surface">
      <div className="px-6 pt-7">
        <div className="text-[26px] font-bold leading-[35px] tracking-tight text-brand">GhurboDesh</div>
        <div className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-muted">{subtitle}</div>
      </div>

      <nav className="mt-12 flex-1 space-y-6 overflow-y-auto px-4">
        {sections.map((section) => (
          <div key={section.title}>
            <div className="eyebrow px-2 pb-3">{section.title}</div>
            <div className="space-y-2">
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}
                  className={({ isActive }) =>
                    `flex h-11 items-center gap-3 rounded-[10px] px-3.5 text-sm font-medium transition-colors ${
                      isActive ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-page"
                    }`}>
                  <Icon name={item.icon} className="shrink-0" />
                  <span className="flex-1 whitespace-nowrap">{item.label}</span>
                  {item.badge ? (
                    <span className="rounded-full bg-pending-soft px-2 py-0.5 text-xs font-semibold text-pending">{item.badge}</span>
                  ) : null}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {footer && (
        <div className="mx-6 border-t border-line py-5">
          <div className="text-[13px] font-semibold text-ink">{footer.title}</div>
          <div className="text-xs text-muted">{footer.subtitle}</div>
        </div>
      )}
    </aside>
  );
}
