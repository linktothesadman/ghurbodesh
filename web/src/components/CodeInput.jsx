import { useRef } from "react";

// Six single-digit boxes for the booking confirmation code. Supports typing, backspace and paste.
export default function CodeInput({ value, onChange, onComplete, disabled }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const setAt = (i, d) => {
    const next = (value.slice(0, i) + d + value.slice(i + 1)).replace(/\D/g, "").slice(0, 6);
    onChange(next);
    return next;
  };

  const handleChange = (i, e) => {
    const typed = e.target.value.replace(/\D/g, "");
    if (!typed) return;
    if (typed.length > 1) return handlePaste(typed);
    const next = setAt(i, typed);
    if (i < 5) refs.current[i + 1]?.focus();
    if (next.length === 6) onComplete?.(next);
  };

  const handlePaste = (text) => {
    const code = text.replace(/\D/g, "").slice(0, 6);
    onChange(code);
    refs.current[Math.min(code.length, 5)]?.focus();
    if (code.length === 6) onComplete?.(code);
  };

  const handleKey = (i, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (digits[i]) onChange(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) { onChange(value.slice(0, i - 1) + value.slice(i)); refs.current[i - 1]?.focus(); }
    } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
    else if (e.key === "Enter" && value.length === 6) onComplete?.(value);
  };

  return (
    <div className="flex gap-2 sm:gap-3" onPaste={(e) => { e.preventDefault(); handlePaste(e.clipboardData.getData("text")); }}>
      {digits.map((d, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} value={d} disabled={disabled}
          inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label={`Digit ${i + 1}`}
          onChange={(e) => handleChange(i, e)} onKeyDown={(e) => handleKey(i, e)} onFocus={(e) => e.target.select()}
          className="h-14 w-11 shrink-0 rounded-[12px] sm:h-16 sm:w-14 border border-line bg-surface text-center text-2xl font-semibold text-ink outline-none
            focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-page" />
      ))}
    </div>
  );
}
