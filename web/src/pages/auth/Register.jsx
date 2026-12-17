import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ErrorNote } from "../../components/States";
import { homeFor, useSession } from "../../lib/SessionContext";
import { AuthShell } from "./Login";

// New traveller accounts (staff and admin accounts are made by the Tourism Board)
export default function Register() {
  const { t } = useLanguage();
  const { user, register } = useSession();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (user && !busy) return <Navigate to={homeFor(user)} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (form.password !== form.confirm) return setError(new Error("The passwords don't match"));
    setBusy(true);
    setError(null);
    try {
      const { confirm, ...body } = form;
      navigate(homeFor(await register(body)), { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const field = (key, label, props) => (
    <label className="block">
      <span className="text-[13px] font-medium text-ink-2">{t(label)}</span>
      <input className="input mt-1" value={form[key]} onChange={set(key)} {...props} />
    </label>
  );
  return (
    <AuthShell title="Create a traveller account" subtitle="Save places, pay for trips and review your stays.">
      <form className="space-y-4" onSubmit={submit}>
        {field("name", "Full name", { required: true, autoComplete: "name", autoFocus: true })}
        {field("email", "Email", { type: "email", required: true, autoComplete: "email" })}
        {field("phone", "Phone (optional)", { type: "tel", autoComplete: "tel" })}
        {field("password", "Password (at least 8 characters)", { type: "password", required: true, minLength: 8, autoComplete: "new-password" })}
        {field("confirm", "Confirm password", { type: "password", required: true, minLength: 8, autoComplete: "new-password" })}
        <ErrorNote error={error} />
        <button className="btn-primary h-11 w-full" disabled={busy}>{t(busy ? "Creating account…" : "Create account")}</button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">{t("Already have an account?")} <Link to="/login" className="font-semibold text-brand hover:underline">{t("Sign in")}</Link></p>
    </AuthShell>
  );
}
