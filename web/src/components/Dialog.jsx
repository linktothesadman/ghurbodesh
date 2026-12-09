import { useEffect, useRef } from "react";

// Centered confirmation dialog (480px wide) over a dimmed page
export default function Dialog({ open, onClose, children, labelledBy }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector("textarea, input, button[data-autofocus]")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy}
        className="w-full max-w-[480px] rounded-[18px] bg-surface p-7 shadow-2xl">
        {children}
      </div>
    </div>
  );
}
