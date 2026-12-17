import LanguageToggle from "../../components/LanguageToggle";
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

export function AuthShell({ title, subtitle, children }) {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen items-start justify-center bg-panel px-4 py-12">
      <div className="w-full max-w-[460px]">
        <Link to="/demo" className="mb-6 block text-center text-[26px] font-bold tracking-tight text-brand">GhurboDesh</Link>
        <div className="mb-3 flex justify-end"><LanguageToggle /></div>
        <div className="card p-8 shadow-sm">
          <h1 className="text-[22px] font-semibold text-ink">{t(title)}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{t(subtitle)}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
