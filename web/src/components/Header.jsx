import Icon from "./Icon";

// Top bar (88px): section title, optional search, signed-in person
export default function Header({ title, search, user }) {
  return (
    <header className="sticky top-0 z-10 flex h-[88px] items-center gap-6 border-b border-line bg-surface/95 px-8 backdrop-blur">
      <h1 className="text-lg font-semibold text-ink">{title}</h1>
      <div className="flex-1" />
      {search && (
        <label className="relative w-[338px]">
          <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input className="input pl-10" placeholder={search.placeholder} value={search.value}
            onChange={(e) => search.onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search.onSubmit?.()} />
        </label>
      )}
      {user && (
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
            {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-ink">{user.name}</div>
            <div className="text-xs text-muted">{user.role}</div>
          </div>
        </div>
      )}
    </header>
  );
}
