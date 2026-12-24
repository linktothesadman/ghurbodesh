import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../lib/LanguageContext";
import FigmaIcon from "./FigmaIcon";
import Icon from "./Icon";
import UserMenu from "./UserMenu";

// Top bar (88px): section title, optional search, signed-in person
export default function Header({ title, search, onMenu }) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-line bg-surface px-3 sm:px-6 lg:h-[88px] lg:gap-0 lg:px-8">
      {onMenu && (
        <button type="button" onClick={onMenu} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-panel lg:hidden" aria-label="Open menu">
          <Icon name="menu" size={22} />
        </button>
      )}
      <h1 className="min-w-0 truncate text-base font-semibold leading-6 text-ink">{t(title)}</h1>
      <div className="flex-1" />
      {search && (
        <label className="relative mr-4 hidden w-[220px] md:block xl:mr-6 xl:w-[338px]">
          <FigmaIcon name="search" className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-[41px]" placeholder={t(search.placeholder)} value={search.value}
            onChange={(e) => search.onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search.onSubmit?.()} />
        </label>
      )}
      <div className="flex h-10 shrink-0 items-center gap-2 sm:border-l sm:border-line sm:pl-4 lg:gap-0 lg:pl-6">
        <div className="lg:mr-4"><LanguageToggle /></div>
        <UserMenu />
      </div>
    </header>
  );
}
