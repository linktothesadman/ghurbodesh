import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ErrorNote, Loading } from "../../components/States";
import { api } from "../../lib/api";
import { homeFor, useSession } from "../../lib/SessionContext";
import { AuthShell } from "./Login";

// Change your password. Staff whose password was set by their hotel manager are sent here before anything else.
export default function ChangePassword() {
  const { user, checking, setUser, signOut } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", repeat: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  if (checking) return <Loading label="Signing you in…" />;
  if (!user) return <Navigate to="/login?next=/account/password" replace />;
  const forced = Boolean(user.mustChangePassword);
  const next = params.get("next");
  const home = next && next.startsWith("/") && !next.startsWith("//") && next !== "/account/password" ? next : homeFor(user);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.repeat) return setError(new Error("The two new passwords are different"));
    setBusy(true); setError(null);
    try {
      const res = await api("/api/auth/change-password", { method: "POST", body: { currentPassword: form.currentPassword, newPassword: form.newPassword } });
      setUser(res.user);
      if (forced) return navigate(home, { replace: true });
      setDone(true); setBusy(false);
      setForm({ currentPassword: "", newPassword: "", repeat: "" });
    } catch (err) {
      setError(err); setBusy(false);
    }
  };

  return (
    <AuthShell title={forced ? "Choose your own password" : "Change password"}
      subtitle={forced ? `Welcome, ${user.name}. Your hotel manager set a temporary password for you. Choose a new one that only you know before you start.` : `Signed in as ${user.email}.`}>
      {done && <div className="mb-4 rounded-[10px] bg-brand-soft px-4 py-3 text-sm text-brand">Your password was changed.</div>}
      <form className="space-y-4" onSubmit={save}>
        <label className="block">
          <span className="text-[13px] font-medium text-ink-2">{forced ? "Temporary password" : "Current password"}</span>
          <input className="input mt-1" type="password" autoComplete="current-password" required autoFocus value={form.currentPassword} onChange={set("currentPassword")} />
        </label>
        <label className="block">
          <span className="text-[13px] font-medium text-ink-2">New password (at least 8 characters)</span>
          <input className="input mt-1" type="password" autoComplete="new-password" required minLength={8} value={form.newPassword} onChange={set("newPassword")} />
        </label>
        <label className="block">
          <span className="text-[13px] font-medium text-ink-2">New password again</span>
          <input className="input mt-1" type="password" autoComplete="new-password" required minLength={8} value={form.repeat} onChange={set("repeat")} />
        </label>
        <ErrorNote error={error} />
        <button className="btn-primary h-11 w-full" disabled={busy}>{busy ? "Saving…" : forced ? "Save and continue" : "Change password"}</button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        {forced
          ? <button className="text-brand hover:underline" onClick={() => { signOut(); navigate("/login", { replace: true }); }}>Sign out</button>
          : <Link to={home} className="text-brand hover:underline">Back</Link>}
      </p>
    </AuthShell>
  );
}
