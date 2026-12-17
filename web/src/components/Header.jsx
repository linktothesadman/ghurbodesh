import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../lib/LanguageContext";
import FigmaIcon from "./FigmaIcon";
import UserMenu from "./UserMenu";

// Top bar (88px): section title, optional search, signed-in person
export default function Header({ title, search }) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-10 flex h-[88px] items-center border-b border-line bg-surface px-8">
      <h1 className="text-base font-semibold leading-6 text-ink">{t(title)}</h1>
      <div className="flex-1" />
      {search && (
        <label className="relative mr-6 w-[338px]">
          <FigmaIcon name="search" className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-[41px]" placeholder={t(search.placeholder)} value={search.value}
            onChange={(e) => search.onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search.onSubmit?.()} />
        </label>
      )}
      <div className="flex h-10 items-center border-l border-line pl-6">
        <div className="mr-4"><LanguageToggle /></div>
        <UserMenu />
      </div>
    </header>
  );
}
