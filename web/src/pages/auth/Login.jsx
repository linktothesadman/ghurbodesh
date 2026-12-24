import LanguageToggle from "../../components/LanguageToggle";
import Icon from "../../components/Icon";
import { LeafMark, LeafSprig } from "../../components/Leaves";
import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ErrorNote } from "../../components/States";
import { homeFor, useSession } from "../../lib/SessionContext";
import DemoAccounts, { DEMO_PASSWORD } from "./DemoAccounts";

// Sign in for every role; the demo accounts sign in with one click
export default function Login() {
  const { t } = useLanguage();
  const { user, login, notice } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const next = params.get("next");
  const go = (u) => navigate(next && next.startsWith("/") && !next.startsWith("//") ? next : homeFor(u), { replace: true });
  if (user && !busy) return <Navigate to={homeFor(user)} replace />;

  async function signIn(email, password) {
    setBusy(true);
    setError(null);
    try {
      go(await login(email, password));
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Travellers, hotel staff and the Tourism Board all sign in here.">
      {notice && <div className="mb-4 rounded-[10px] bg-pending-soft px-4 py-3 text-sm text-pending">{notice}</div>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); signIn(form.email, form.password); }}>
        <label className="block">
          <span className="text-[13px] font-medium text-ink-2">{t("Email")}</span>
          <input className="input mt-1" type="email" autoComplete="email" required autoFocus value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="block">
          <span className="text-[13px] font-medium text-ink-2">{t("Password")}</span>
          <input className="input mt-1" type="password" autoComplete="current-password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <ErrorNote error={error} />
        <button className="btn-primary h-11 w-full" disabled={busy}>{t(busy ? "Signing in…" : "Sign in")}</button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">{t("New traveller?")} <Link to="/register" className="font-semibold text-brand hover:underline">{t("Create an account")}</Link></p>

      <div className="mt-8 border-t border-line pt-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold text-ink">{t("Demo accounts")}</h2>
          <span className="text-[12px] text-muted">password <code className="font-mono text-ink">{DEMO_PASSWORD}</code></span>
        </div>
        <DemoAccounts busy={busy} onPick={(a) => { setForm({ email: a.email, password: DEMO_PASSWORD }); signIn(a.email, DEMO_PASSWORD); }} />
        <p className="mt-4 text-center text-[13px] text-muted"><Link to="/demo" className="text-brand hover:underline">{t("Demo guide")}</Link>: every screen and the data to try.</p>
      </div>
    </AuthShell>
  );
}

const HIGHLIGHTS = [
  { icon: "verified", text: "Hotels verified by the Tourism Board" },
  { icon: "card", text: "Book, pay and get your check-in code by email" },
  { icon: "compass", text: "Plan trips with GhurboBot and save places you love" },
];

// Frame for sign in, sign up and password pages: a travel photo beside the form (above it on phones)
export function AuthShell({ title, subtitle, children }) {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-panel lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative h-60 overflow-hidden sm:h-64 lg:sticky lg:top-0 lg:h-screen">
        <img src="/hotel-images/1540541338287-41700207dee6.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-dark/95 via-brand-dark/60 to-brand-dark/20 lg:bg-gradient-to-tr lg:from-brand-dark/90 lg:via-brand-dark/45 lg:to-brand-dark/15" />
        <LeafSprig className="absolute -bottom-10 -right-8 hidden w-[260px] rotate-[-20deg] text-white/[0.14] lg:block" />
        <div className="relative flex h-full flex-col justify-between p-6 pb-10 text-white sm:p-8 sm:pb-12 lg:p-12">
          <Link to="/demo" className="flex items-center gap-1.5 text-[24px] font-bold tracking-tight lg:text-[28px]">GhurboDesh<LeafMark className="h-5 w-5 -translate-y-1 text-[#cfe3b4] lg:h-6 lg:w-6" /></Link>
          <div className="max-w-[460px]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">{t("Travel Bangladesh")}</div>
            <p className="mt-2 text-[22px] font-semibold leading-tight sm:text-[26px] lg:text-[36px]">{t("Stay somewhere trusted, from Cox's Bazar to Sylhet.")}</p>
            <ul className="mt-8 hidden space-y-3.5 lg:block">
              {HIGHLIGHTS.map((h) => (
                <li key={h.icon} className="flex items-center gap-3 text-[15px] text-white/90">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/25 backdrop-blur"><Icon name={h.icon} size={17} /></span>
                  {t(h.text)}
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden text-xs text-white/60 lg:block">CSE471 · Group 04</div>
        </div>
      </aside>

      <main className="relative -mt-6 rounded-t-[20px] bg-panel px-4 pb-12 pt-6 sm:px-6 lg:mt-0 lg:flex lg:min-h-screen lg:items-center lg:justify-center lg:rounded-none lg:py-12">
        <LeafSprig className="absolute right-0 top-10 hidden w-[150px] -scale-x-100 rotate-[160deg] text-brand/[0.1] lg:block" />
        <LeafSprig className="absolute bottom-0 left-2 hidden w-[120px] rotate-[24deg] text-[#8a6d3b]/[0.1] lg:block" />
        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="mb-3 flex justify-end"><LanguageToggle /></div>
          <div className="card p-6 shadow-[0_12px_40px_-16px_rgba(17,85,64,0.25)] sm:p-8">
            <h1 className="text-[24px] font-semibold text-ink">{t(title)}</h1>
            <p className="mb-6 mt-1 text-sm text-muted">{t(subtitle)}</p>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
