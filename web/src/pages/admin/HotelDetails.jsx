import { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import Dialog from "../../components/Dialog";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { formatDate, formatLongDate } from "../../lib/format";

const backTo = { pending: "/admin/applications", approved: "/admin/verified", rejected: "/admin/rejected" };

function Field({ label, children, wide }) {
  return (
    <div className={wide ? "col-span-3" : ""}>
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-1 text-[15px] font-medium text-ink">{children || "—"}</div>
    </div>
  );
}

function Section({ title, subtitle, children, className = "" }) {
  return (
    <section className={`card p-6 ${className}`}>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function HotelDetails() {
  const { slug } = useParams();
  const { refreshStats } = useOutletContext();
  const { data, error, loading, reload } = useApi(`/api/admin/hotels/${slug}`);
  const [dialog, setDialog] = useState(null); // "approve" | "reject" | null
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  const hotel = data.hotel;
  const lastDecision = data.history?.[0];

  const close = () => { if (!busy) { setDialog(null); setActionError(null); } };
  const decide = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await api(`/api/admin/hotels/${hotel.slug}/${dialog}`, {
        method: "PATCH",
        body: dialog === "reject" ? { reason: reason.trim() } : undefined,
      });
      setNotice(res.message);
      setDialog(null);
      setReason("");
      reload();
      refreshStats();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(false);
    }
  };

  const images = hotel.images?.length ? hotel.images.slice(0, 2) : [null, null];

  return (
    <div className="space-y-6">
      <Link to={backTo[hotel.approvalStatus] || "/admin"} className="btn-secondary h-10">
        <Icon name="back" size={18} /> Back to applications
      </Link>

      <div className="flex items-end justify-between gap-6">
        <div>
          <h2 className="page-title">{hotel.name}</h2>
          <div className="mt-1 text-sm text-muted">Application details</div>
        </div>
        <StatusBadge status={hotel.approvalStatus} className="h-[30px] min-w-[118px] text-[13px]" />
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-[10px] border border-verified/20 bg-verified-soft px-4 py-3 text-sm font-medium text-verified" role="status">
          <Icon name="check" size={18} /> {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,720px)_minmax(0,392px)]">
        <div className="space-y-6">
          <Section title="Hotel information">
            <div className="grid grid-cols-3 gap-x-6 gap-y-5">
              <Field label="Application ID">{hotel.applicationId}</Field>
              <Field label="Location">{hotel.district}</Field>
              <Field label="Submitted on">{formatLongDate(hotel.createdAt)}</Field>
              <Field label="Address" wide>{hotel.address}</Field>
            </div>
          </Section>

          <Section title="Owner & contact">
            <div className="grid grid-cols-3 gap-x-6 gap-y-5">
              <Field label="Owner name">{hotel.owner?.name}</Field>
              <Field label="Phone number">{hotel.owner?.phone}</Field>
              <Field label="Email address">{hotel.owner?.email}</Field>
            </div>
          </Section>

          <Section title="Hotel images" subtitle="Property exterior and guest room">
            <div className="grid grid-cols-2 gap-5">
              {images.map((src, i) => (
                <div key={i} className="grid h-[158px] place-items-center overflow-hidden rounded-[10px] border border-line bg-page text-xs text-faint">
                  {src ? <img src={src} alt={i === 0 ? "Hotel exterior" : "Guest room"} className="h-full w-full object-cover" />
                    : <span>{i === 0 ? "Exterior photo" : "Guest room photo"} not submitted</span>}
                </div>
              ))}
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Trade license" subtitle="Submitted document">
            <div className="rounded-[10px] border border-line bg-page p-6">
              <div className="text-[10px] font-semibold tracking-[0.12em] text-muted">BANGLADESH</div>
              <div className="mt-1 text-[22px] font-bold tracking-wide text-ink">TRADE LICENSE</div>
              <div className="my-5 h-px bg-line" />
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">Business name</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">{hotel.name}</div>
              <div className="mt-4 text-[10px] font-semibold uppercase tracking-wide text-muted">License holder</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">{hotel.owner?.name || "—"}</div>
              <div className="mt-6 flex items-end justify-between text-xs text-ink-2">
                <div>
                  <div>{hotel.tradeLicense?.number || "No number given"}</div>
                  <div className="mt-0.5 text-muted">
                    {hotel.tradeLicense?.validUntil ? `Valid until ${formatLongDate(hotel.tradeLicense.validUntil)}` : "Expiry not given"}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-[10px] bg-rejected-soft text-rejected"><Icon name="file" /></div>
              <div className="flex-1">
                {hotel.tradeLicense?.documentUrl ? (
                  <a href={hotel.tradeLicense.documentUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand hover:underline">trade-license.pdf</a>
                ) : <div className="text-sm font-semibold text-ink">No document uploaded</div>}
                <div className="text-xs text-muted">PDF document</div>
              </div>
            </div>
          </Section>

          {hotel.approvalStatus === "pending" ? (
            <section className="card p-6">
              <h3 className="text-[17px] font-semibold text-ink">Review this application</h3>
              <p className="mt-0.5 text-xs text-muted">Check the details before making a decision.</p>
              <div className="mt-5 grid grid-cols-2 gap-4">
                <button className="btn-primary" onClick={() => setDialog("approve")}><Icon name="check" size={18} /> Approve</button>
                <button className="btn-danger-outline" onClick={() => setDialog("reject")}><Icon name="x" size={18} /> Reject</button>
              </div>
            </section>
          ) : (
            <section className="card p-6">
              <h3 className="text-[17px] font-semibold text-ink">Decision</h3>
              <p className="mt-1 text-sm text-ink-2">
                {hotel.approvalStatus === "approved" ? "Approved" : "Rejected"} by {hotel.reviewedBy || "an administrator"} on {formatDate(hotel.reviewedAt)}.
              </p>
              {hotel.rejectionReason && (
                <p className="mt-3 rounded-[10px] bg-rejected-soft px-3 py-2 text-sm text-rejected">{hotel.rejectionReason}</p>
              )}
              {lastDecision && <p className="mt-3 text-xs text-muted">Recorded in the audit log.</p>}
            </section>
          )}
        </div>
      </div>

      <Dialog open={dialog === "approve"} onClose={close} labelledBy="approve-title">
        <div className="grid h-11 w-11 place-items-center rounded-full bg-verified-soft text-verified"><Icon name="check" size={22} /></div>
        <h2 id="approve-title" className="mt-5 text-[26px] font-bold leading-[35px] text-ink">Approve this hotel?</h2>
        <div className="mt-2 text-[15px] font-semibold text-ink-2">{hotel.name} · {hotel.applicationId}</div>
        <p className="mt-3 text-sm text-ink-2">This hotel will be added to your verified hotel partners.</p>
        <p className="mt-1 text-[13px] text-muted">You can find it under Verified Hotels after confirming.</p>
        <ErrorNote error={actionError} className="mt-4" />
        <div className="mt-7 flex justify-end gap-3">
          <button className="btn-secondary w-[132px]" onClick={close} disabled={busy}>Cancel</button>
          <button className="btn-primary w-[136px]" onClick={decide} disabled={busy} data-autofocus>{busy ? "Approving…" : "Confirm"}</button>
        </div>
      </Dialog>

      <Dialog open={dialog === "reject"} onClose={close} labelledBy="reject-title">
        <div className="grid h-11 w-11 place-items-center rounded-full bg-rejected-soft text-rejected"><Icon name="x" size={22} /></div>
        <h2 id="reject-title" className="mt-5 text-[26px] font-bold leading-[35px] text-ink">Reject this application?</h2>
        <div className="mt-2 text-[15px] font-semibold text-ink-2">{hotel.name} · {hotel.applicationId}</div>
        <p className="mt-3 text-sm text-ink-2">The owner will be notified with the reason below.</p>
        <label className="mt-5 block text-[13px] font-medium text-ink-2" htmlFor="reject-reason">Reason for rejection</label>
        <textarea id="reject-reason" rows={4} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="Trade license is unclear. Please upload a readable copy."
          className="input mt-2 h-[104px] resize-none py-3" />
        <p className="mt-2 text-xs text-muted">The reason will be included in the owner’s notification.</p>
        <ErrorNote error={actionError} className="mt-4" />
        <div className="mt-7 flex justify-end gap-3">
          <button className="btn-secondary w-[132px]" onClick={close} disabled={busy}>Cancel</button>
          <button className="btn-danger w-[136px]" onClick={decide} disabled={busy || reason.trim().length < 5}>{busy ? "Rejecting…" : "Confirm"}</button>
        </div>
      </Dialog>
    </div>
  );
}
