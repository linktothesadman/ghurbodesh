import { useState } from "react";
import Icon from "../../components/Icon";
import Dialog from "../../components/Dialog";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";

// Staff Account Delegation: the hotel manager creates staff accounts, gives each a staff role and decides which hotels it works at
export default function Staff() {
  const { data, error, loading, reload } = useApi("/api/staff");
  const [editing, setEditing] = useState(null); // null = closed, {} = new account, staff = edit
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState(null);

  const done = (message) => { setEditing(null); setRemoving(null); setNotice({ text: message }); reload(); };
  const toggle = async (s) => {
    try {
      const res = await api(`/api/staff/${s._id}`, { method: "PATCH", body: { active: !s.active } });
      done(res.message);
    } catch (err) {
      setNotice({ text: err.message, error: true });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Staff account delegation</div>
          <h1 className="page-title mt-1">Hotel staff</h1>
          <p className="mt-1 max-w-[720px] text-[15px] text-muted">
            Create accounts for your staff, give each one a role and pick the hotels they work at. The role decides what they
            can do there; no staff role can change prices, room listings or staff accounts. New staff choose their own
            password the first time they sign in.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setEditing({})} disabled={!data?.hotels.length}><Icon name="plus" size={16} /> Add staff</button>
      </div>

      {notice && (
        <div className={`flex items-center justify-between rounded-[8px] border px-4 py-3 text-sm ${notice.error ? "border-rejected/20 bg-rejected-soft text-rejected" : "border-brand/20 bg-brand-soft text-brand"}`} role="status">
          <span>{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><Icon name="x" size={16} /></button>
        </div>
      )}
      {data && !data.hotels.length && (
        <div className="rounded-[8px] border border-line bg-panel px-5 py-4 text-sm text-ink-2">
          No verified hotels are assigned to your account yet, so you can't add staff. Ask a Tourism Board admin to add your hotel to your account.
        </div>
      )}

      {loading && !data && <Loading />}
      <ErrorNote error={error} onRetry={reload} />
      {data && (data.staff.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead className="border-b border-line bg-panel text-xs text-muted">
              <tr><th className="px-5 py-3 font-medium">Name</th><th className="px-5 py-3 font-medium">Role</th><th className="px-5 py-3 font-medium">Works at</th><th className="px-5 py-3 font-medium">Police verification</th><th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Last sign-in</th><th className="px-5 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.staff.map((s) => (
                <tr key={s._id} className={s.active ? "" : "bg-page/60"}>
                  <td className="px-5 py-4">
                    <div className="font-semibold text-ink">{s.name}</div>
                    <div className="text-xs text-muted">{s.email}{s.phone ? ` · ${s.phone}` : ""}</div>
                  </td>
                  <td className="px-5 py-4 text-ink-2">{s.roleLabel}</td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1">
                      {s.allHotels ? <span className="text-xs text-muted">Every hotel (older account)</span>
                        : s.hotels.map((h) => <span key={h._id} className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">{h.name}</span>)}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {s.policeVerified
                      ? <span className="whitespace-nowrap rounded-full bg-verified-soft px-2 py-0.5 text-[11px] font-semibold text-verified">Verified</span>
                      : <span className="whitespace-nowrap rounded-full bg-page px-2 py-0.5 text-[11px] font-medium text-muted">Not verified</span>}
                  </td>
                  <td className="px-5 py-4"><StatusBadge status={s.active ? "active" : "disabled"} />{s.mustChangePassword && <div className="mt-1 text-[11px] text-muted">Has not chosen a password yet</div>}</td>
                  <td className="px-5 py-4 text-xs text-muted">{s.lastLoginAt ? formatDate(s.lastLoginAt) : "Never"}</td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <button className="btn-secondary h-9 px-3" onClick={() => setEditing(s)}><Icon name="edit" size={15} /> Edit</button>
                      <button className="btn-secondary h-9 px-3" onClick={() => toggle(s)}>{s.active ? "Disable" : "Enable"}</button>
                      <button className="btn-danger-outline h-9 px-3" onClick={() => setRemoving(s)} aria-label={`Remove ${s.name}`}><Icon name="trash" size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty title="No staff yet">Add a receptionist, housekeeper or cashier for your hotels.</Empty>)}

      {editing && <StaffDialog staff={editing} hotels={data?.hotels || []} roles={data?.roles || []} onClose={() => setEditing(null)} onDone={done} />}
      {removing && <RemoveDialog staff={removing} onClose={() => setRemoving(null)} onDone={done} />}
    </div>
  );
}

function StaffDialog({ staff, hotels, roles, onClose, onDone }) {
  const isNew = !staff._id;
  const [form, setForm] = useState({
    name: staff.name || "", email: staff.email || "", phone: staff.phone || "", policeVerified: staff.policeVerified === true, password: "", staffRole: staff.staffRole || "agent",
    hotels: staff.hotels?.map((h) => h._id) || (hotels.length === 1 ? [hotels[0]._id] : []),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toggleHotel = (id) => setForm({ ...form, hotels: form.hotels.includes(id) ? form.hotels.filter((h) => h !== id) : [...form.hotels, id] });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const body = isNew ? form : { name: form.name, phone: form.phone, policeVerified: form.policeVerified, staffRole: form.staffRole, hotels: form.hotels, ...(form.password ? { password: form.password } : {}) };
      const res = await api(isNew ? "/api/staff" : `/api/staff/${staff._id}`, { method: isNew ? "POST" : "PATCH", body });
      onDone(res.message);
    } catch (err) {
      setError(err); setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} labelledBy="staff-title">
      <form onSubmit={save}>
        <h2 id="staff-title" className="text-xl font-semibold text-ink">{isNew ? "Add hotel staff" : `Edit ${staff.name}`}</h2>
        <div className="mt-4 grid gap-3">
          <label className="text-xs text-muted">Full name
            <input className="input mt-1" required value={form.name} onChange={set("name")} />
          </label>
          <label className="text-xs text-muted">Email (used to sign in)
            <input className="input mt-1" type="email" required disabled={!isNew} value={form.email} onChange={set("email")} />
          </label>
          <label className="text-xs text-muted">Mobile number (optional)
            <input className="input mt-1" inputMode="numeric" placeholder="01XXXXXXXXX" value={form.phone} onChange={set("phone")} />
          </label>
          {/* A checkbox gives a real true/false value (e.target.checked), not the text "true" or "false" */}
          <label className="flex items-center gap-2 rounded-[6px] border border-line px-3 py-2 text-sm text-ink">
            <input type="checkbox" checked={form.policeVerified} onChange={(e) => setForm({ ...form, policeVerified: e.target.checked })} />
            Police verification done
          </label>
          <fieldset>
            <legend className="text-xs text-muted">Role</legend>
            <div className="mt-1 grid gap-1.5">
              {roles.map((r) => (
                <label key={r.value} className={`flex items-start gap-2 rounded-[6px] border px-3 py-2 text-sm ${form.staffRole === r.value ? "border-brand bg-brand-soft" : "border-line"}`}>
                  <input type="radio" name="staffRole" className="mt-1" checked={form.staffRole === r.value} onChange={() => setForm({ ...form, staffRole: r.value })} />
                  <span><span className="font-medium text-ink">{r.label}</span><span className="block text-xs text-muted">{r.about}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="text-xs text-muted">{isNew ? "Temporary password (at least 8 characters, they change it when they first sign in)" : "Reset password (leave empty to keep the current one)"}
            <input className="input mt-1" type="password" autoComplete="new-password" required={isNew} minLength={8} value={form.password} onChange={set("password")} />
          </label>
          <fieldset>
            <legend className="text-xs text-muted">Works at</legend>
            <div className="mt-1 grid gap-1.5">
              {hotels.map((h) => (
                <label key={h._id} className="flex items-center gap-2 rounded-[6px] border border-line px-3 py-2 text-sm text-ink">
                  <input type="checkbox" checked={form.hotels.includes(h._id)} onChange={() => toggleHotel(h._id)} />
                  {h.name} <span className="text-xs text-muted">· {h.district}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <ErrorNote error={error} className="mt-3" />
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || !form.hotels.length}>{busy ? "Saving…" : isNew ? "Create account" : "Save changes"}</button>
        </div>
      </form>
    </Dialog>
  );
}

function RemoveDialog({ staff, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const remove = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api(`/api/staff/${staff._id}`, { method: "DELETE" });
      onDone(res.message);
    } catch (err) {
      setError(err); setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} labelledBy="remove-staff-title">
      <h2 id="remove-staff-title" className="text-xl font-semibold text-ink">Remove {staff.name}?</h2>
      <p className="mt-2 text-sm text-ink-2">They will no longer be able to sign in. Check-ins they already did keep their name. To stop access for a while instead, disable the account.</p>
      <ErrorNote error={error} className="mt-3" />
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn-secondary" data-autofocus onClick={onClose}>Keep account</button>
        <button className="btn-danger" disabled={busy} onClick={remove}>{busy ? "Removing…" : "Remove account"}</button>
      </div>
    </Dialog>
  );
}
