import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { formatDate, formatTime } from "../../lib/format";

// Every email the app sent to the signed-in user (booking codes, receipts, ...).
// When no email service is set up this is the only place the emails can be read.
export default function Inbox() {
  const { t } = useLanguage();
  const { user, userId } = useSession();
  const { data, error, loading, reload } = useApi(`/api/emails/mine?u=${userId}`);
  const [openId, setOpenId] = useState(null);
  const emails = data?.emails || [];
  const open = emails.find((e) => e._id === openId) || emails[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Emails to {user?.email}</div>
          <h1 className="page-title mt-1">{t("Inbox")}</h1>
          <p className="mt-1 text-[15px] text-muted">{t("A copy of every email GhurboDesh sent you, such as your booking check-in codes.")}</p>
        </div>
        <button className="btn-secondary h-9 px-4" onClick={reload}>{t("Refresh")}</button>
      </div>

      {data && !data.service.configured && (
        <div className="flex items-start gap-3 rounded-[8px] border border-line bg-panel px-5 py-3 text-sm text-ink-2">
          <Icon name="mail" size={18} className="mt-0.5 text-brand" />
          <span>No email service is set up on this server, so emails are kept here instead of being delivered. Set the Gmail settings (<code>SMTP_HOST</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>) in <code>api/.env</code> to send them for real.</span>
        </div>
      )}

      {user?.role === "admin" && <TestEmail service={data?.service} onSent={reload} />}

      {loading && !data && <Loading />}
      <ErrorNote error={error} onRetry={reload} />
      {data && (emails.length ? (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <ul className="card divide-y divide-line overflow-hidden">
            {emails.map((e) => (
              <li key={e._id}>
                <button onClick={() => setOpenId(e._id)}
                  className={`block w-full px-4 py-3 text-left hover:bg-page ${open?._id === e._id ? "bg-brand-soft" : ""}`}>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>{formatDate(e.createdAt)} · {formatTime(e.createdAt)}</span>
                    <StatusBadge status={e.status} className="min-w-0" />
                  </div>
                  <div className="mt-1 line-clamp-2 text-sm font-medium text-ink">{e.subject}</div>
                </button>
              </li>
            ))}
          </ul>
          {open && (
            <article className="card overflow-hidden">
              <header className="border-b border-line px-5 py-4">
                <h2 className="text-[17px] font-semibold text-ink">{open.subject}</h2>
                <div className="mt-1 text-xs text-muted">
                  To {open.to} · {formatDate(open.createdAt)} {formatTime(open.createdAt)}
                  {open.provider && ` · sent with ${open.provider}`}
                  {open.status === "failed" && open.error && <span className="text-rejected"> · {open.error}</span>}
                </div>
              </header>
              {/* The email's own HTML, shown in a sandbox so it cannot run scripts or touch this page */}
              <iframe title={open.subject} sandbox="" srcDoc={open.html} className="h-[560px] w-full bg-white" />
            </article>
          )}
        </div>
      ) : <Empty title={t("No emails yet")}>Book a room from a <Link to="/hotels" className="text-brand hover:underline">hotel page</Link> and your check-in code will arrive here.</Empty>)}
    </div>
  );
}

// Admins can check the email service works by sending a test email
function TestEmail({ service, onSent }) {
  const { user } = useSession();
  const [to, setTo] = useState(user?.email || "");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setResult(null);
    try {
      const res = await api("/api/emails/test", { method: "POST", body: { to } });
      setResult({ text: res.message });
      onSent();
    } catch (err) {
      setResult({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={send} className="card flex flex-wrap items-center gap-3 p-4 text-sm">
      <div className="min-w-[220px] flex-1">
        <div className="font-semibold text-ink">Email service: {service?.name || "…"}</div>
        <div className="text-xs text-muted">{service?.configured ? `Sends from ${service.from}` : "Emails are only saved in the in-app inbox"}</div>
      </div>
      <input className="input h-9 w-64" type="email" required value={to} onChange={(e) => setTo(e.target.value)} aria-label="Send a test email to" />
      <button className="btn-primary h-9 px-4" disabled={busy}>{busy ? "Sending…" : "Send test email"}</button>
      {result && <div className={`w-full text-xs ${result.error ? "text-rejected" : "text-verified"}`}>{result.text}</div>}
    </form>
  );
}
