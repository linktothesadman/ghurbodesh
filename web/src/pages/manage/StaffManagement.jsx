import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { Loading, ErrorNote, Empty } from "../../components/States";

const EMPTY = {
  name: "",
  email: "",
  phone: "",
  password: "",
  assignedHotel: ""
};

export default function StaffManagement() {
  const { t } = useLanguage();
  const staff = useApi("/api/staff");
  const properties = useApi("/api/frontdesk/properties");

  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");

  const hotels = properties.data?.hotels || [];
  const accounts = staff.data?.staff || [];

  const field = (key, value) =>
    setForm(old => ({ ...old, [key]: value }));

  const reset = () => {
    setEditing(null);
    setForm(EMPTY);
    setError(null);
  };

  const edit = (user) => {
    setEditing(user._id);
    setForm({
      ...EMPTY,
      name: user.name || "",
      phone: user.phone || ""
    });
    setNotice("");
    setError(null);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice("");

    try {
      const result = await api(
        editing ? `/api/staff/${editing}` : "/api/staff",
        {
          method: editing ? "PATCH" : "POST",
          body: editing
            ? { name: form.name, phone: form.phone }
            : form
        }
      );

      reset();
      setNotice(result.message);
      staff.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (user) => {
    const active = user.isActive !== false;

    if (!window.confirm(
      `${active ? "Deactivate" : "Activate"} ${user.name}?`
    )) return;

    setBusy(true);
    setError(null);
    setNotice("");

    try {
      const result = await api(`/api/staff/${user._id}`, {
        method: "PATCH",
        body: { isActive: !active }
      });

      setNotice(result.message);
      staff.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow">{t("Property management")}</div>
        <h2 className="page-title mt-1">{t("Staff Management")}</h2>
        <p className="mt-1 text-sm text-muted">
          Create and manage front-desk accounts for your properties.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          ["Total staff", accounts.length],
          ["Active", accounts.filter(u => u.isActive !== false).length],
          ["Inactive", accounts.filter(u => u.isActive === false).length]
        ].map(([label, count]) => (
          <div key={label} className="card p-5">
            <div className="text-sm text-muted">{label}</div>
            <div className="mt-2 text-3xl font-bold text-ink">
              {count}
            </div>
          </div>
        ))}
      </div>

      <ErrorNote error={error} />
      <ErrorNote error={properties.error} onRetry={properties.reload} />

      {notice && (
        <div className="rounded-lg bg-verified-soft p-4 text-sm text-verified" role="status">
          {notice}
        </div>
      )}

      <section className="card p-6">
        <h3 className="text-lg font-semibold text-ink">
          {editing ? "Edit Staff Account" : "Create Staff Account"}
        </h3>

        <form onSubmit={save} className="mt-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm text-muted">{t("Full name")}</span>
              <input className="input mt-1" required maxLength={80}
                value={form.name}
                onChange={e => field("name", e.target.value)} />
            </label>

            <label>
              <span className="text-sm text-muted">{t("Phone number")}</span>
              <input className="input mt-1" maxLength={30}
                value={form.phone}
                onChange={e => field("phone", e.target.value)} />
            </label>

            {!editing && (
              <>
                <label>
                  <span className="text-sm text-muted">{t("Email address")}</span>
                  <input className="input mt-1" type="email" required
                    value={form.email}
                    onChange={e => field("email", e.target.value)} />
                </label>

                <label>
                  <span className="text-sm text-muted">{t("Password")}</span>
                  <input className="input mt-1" type="password"
                    autoComplete="new-password" minLength={8} required
                    value={form.password}
                    onChange={e => field("password", e.target.value)} />
                </label>

                <label>
                  <span className="text-sm text-muted">{t("Assigned property")}</span>
                  <select className="input mt-1" required
                    value={form.assignedHotel}
                    onChange={e => field("assignedHotel", e.target.value)}>
                    <option value="">Select property</option>
                    {hotels.map(h => (
                      <option key={h._id} value={h._id}>{h.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  <span className="text-sm text-muted">{t("Account role")}</span>
                  <input className="input mt-1" value="Front Desk" disabled />
                </label>
              </>
            )}
          </div>

          <div className="flex justify-end gap-3">
            {editing && (
              <button type="button" className="btn-secondary"
                disabled={busy} onClick={reset}>{t("Cancel")}</button>
            )}

            <button className="btn-primary" type="submit"
              disabled={busy || (!editing && !hotels.length)}>
              {busy ? "Saving..." : editing ? "Save Changes" : "Create Staff Account"}
            </button>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line p-6">
          <h3 className="text-lg font-semibold text-ink">
            Staff Accounts
          </h3>
        </div>

        <ErrorNote error={staff.error} onRetry={staff.reload} />

        {staff.loading && !staff.data && <Loading />}

        {staff.data && !accounts.length && (
          <Empty title="No staff accounts yet" />
        )}

        {!!accounts.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-page text-muted">
                <tr>
                  {["Name", "Email", "Property", "Status", "Actions"].map(h => (
                    <th key={h} className="p-4 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {accounts.map(user => (
                  <tr key={user._id} className="border-t border-line">
                    <td className="p-4 font-semibold">{user.name}</td>
                    <td className="p-4">{user.email}</td>
                    <td className="p-4">
                      {hotels.find(h => h._id === user.assignedHotel)?.name || "Unassigned"}
                    </td>
                    <td className="p-4">
                      <span className={
                        user.isActive === false
                          ? "text-pending"
                          : "text-verified"
                      }>
                        {user.isActive === false ? "Inactive" : "Active"}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button className="btn-secondary"
                          disabled={busy} onClick={() => edit(user)}>
                          Edit
                        </button>
                        <button className="btn-secondary"
                          disabled={busy} onClick={() => toggle(user)}>
                          {user.isActive === false ? "Activate" : "Deactivate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
