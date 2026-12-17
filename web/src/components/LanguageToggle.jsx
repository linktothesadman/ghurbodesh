import { useLanguage } from "../lib/LanguageContext";

export default function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <select
      aria-label="Language / ভাষা"
      title="Language / ভাষা"
      className="h-9 shrink-0 rounded-md border border-line bg-surface px-2 text-xs font-medium text-ink"
      value={language}
      onChange={e => setLanguage(e.target.value)}
    >
      <option value="en">English</option>
      <option value="bn">বাংলা</option>
    </select>
  );
}
