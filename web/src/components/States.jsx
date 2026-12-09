export function Loading({ label = "Loading…", className = "" }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-16 text-sm text-muted ${className}`}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-brand" />
      {label}
    </div>
  );
}

export function ErrorNote({ error, onRetry, className = "" }) {
  if (!error) return null;
  return (
    <div className={`flex items-center justify-between gap-4 rounded-[10px] border border-rejected/20 bg-rejected-soft px-4 py-3 text-sm text-rejected ${className}`} role="alert">
      <span>{error.message || String(error)}</span>
      {onRetry && <button className="font-semibold underline" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="py-16 text-center">
      <div className="text-sm font-semibold text-ink">{title}</div>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}
