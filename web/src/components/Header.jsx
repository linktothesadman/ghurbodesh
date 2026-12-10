import FigmaIcon from "./FigmaIcon";

// Top bar (88px): section title, optional search, signed-in person
export default function Header({ title, search, user }) {
  return (
    <header className="sticky top-0 z-10 flex h-[88px] items-center border-b border-line bg-surface px-8">
      <h1 className="text-base font-semibold leading-6 text-ink">{title}</h1>
      <div className="flex-1" />
      {search && (
        <label className="relative mr-6 w-[338px]">
          <FigmaIcon name="search" className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-[41px]" placeholder={search.placeholder} value={search.value}
            onChange={(e) => search.onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search.onSubmit?.()} />
        </label>
      )}
      {user && (
        <div className="flex h-10 items-center gap-6 border-l border-line pl-6">
          <div className="w-[165px]">
            <div className="text-[13px] font-semibold leading-5 text-ink">{user.name}</div>
            <div className="text-[11px] leading-[17px] text-muted">{user.role}</div>
          </div>
          <FigmaIcon name="chevron" className="text-muted" />
        </div>
      )}
    </header>
  );
}
