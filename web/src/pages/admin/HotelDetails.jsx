import { useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import Dialog from "../../components/Dialog";
import { StatusPill } from "../../components/StatusBadge";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { formatDate, formatLongDate } from "../../lib/format";

const backTo = { pending: "/admin/applications", approved: "/admin/verified", rejected: "/admin/rejected" };

const SAMPLE_PHOTOS = ["/figma/hotel-exterior.jpg", "/figma/guest-room.jpg"];

function Field({ label, children, wide, small }) {
  return (
    <div className={wide ? "col-span-3" : ""}>
      <div className="text-xs leading-[18px] text-muted">{label}</div>
      <div className={`mt-1 text-ink ${small ? "text-[13px] leading-5" : "text-sm font-medium leading-[21px]"}`}>{children || "—"}</div>
    </div>
  );
}

function Section({ title, subtitle, children, className = "" }) {
  return (
    <section className={`panel px-[23px] pb-6 pt-[19px] ${className}`}>
      <h3 className="text-[17px] font-semibold leading-[26px] text-ink">{title}</h3>
      {subtitle && <p className="mt-[3px] text-xs leading-[18px] text-muted">{subtitle}</p>}
      <div className="mt-4">{children}</div>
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

  // Until hotels upload photos, show the design's sample photos (and say so)
  const usingSamples = !hotel.images?.length;
  const images = usingSamples ? SAMPLE_PHOTOS : hotel.images.slice(0, 2);

  return (
    <div>
      <Link to={backTo[hotel.approvalStatus] || "/admin"} className="btn-secondary -mt-2 h-10 w-[188px] text-ink">
        <Icon name="back" size={16} /> Back to applications
      </Link>

      <div className="mt-[18px] flex items-start justify-between gap-6">
        <div>
          <h2 className="page-title">{hotel.name}</h2>
          <div className="mt-1.5 text-[13px] leading-5 text-muted">Application details</div>
        </div>
        <div className="mt-0.5"><StatusPill status={hotel.approvalStatus} /></div>
      </div>

      {notice && (
        <div className="mt-6 flex items-center gap-2 rounded-[6px] border border-brand/20 bg-brand-soft px-4 py-3 text-[13px] font-medium text-brand" role="status">
          <Icon name="check" size={18} /> {notice}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,720px)_minmax(0,392px)]">
        <div className="space-y-[30px]">
          <Section title="Hotel information">
            <div className="grid grid-cols-[230px_220px_1fr] gap-y-[23px]">
              <Field label="Application ID">{hotel.applicationId}</Field>
              <Field label="Location">{hotel.district}</Field>
              <Field label="Submitted on">{formatDate(hotel.createdAt)}</Field>
              <Field label="Address" wide small>{hotel.address}</Field>
            </div>
          </Section>

          <Section title="Owner & contact">
            <div className="grid grid-cols-[220px_210px_1fr] pt-1.5">
              <Field label="Owner name" small>{hotel.owner?.name}</Field>
              <Field label="Phone number" small>{hotel.owner?.phone}</Field>
              <Field label="Email address" small>{hotel.owner?.email}</Field>
            </div>
          </Section>

          <Section title="Hotel images" subtitle={`Property exterior and guest room${usingSamples ? " · sample photos" : ""}`}>
            <div className="grid grid-cols-2 gap-5">
              {images.map((src, i) => (
                <img key={src} src={src} alt={i === 0 ? "Hotel exterior" : "Guest room"} className="h-[158px] w-full rounded-[6px] object-cover" />
              ))}
            </div>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Trade license" subtitle="Submitted document">
            <div className="rounded-[4px] border border-line bg-surface px-[23px] pb-6 pt-[23px]">
              <div className="text-[10px] font-semibold leading-[15px] text-muted">BANGLADESH</div>
              <div className="mt-[9px] text-[19px] font-bold leading-[29px] text-ink">TRADE LICENSE</div>
              <div className="mt-[11px] h-px bg-line" />
              <div className="mt-[19px] text-[10px] leading-[15px] text-muted">Business name</div>
              <div className="mt-[5px] text-[13px] font-semibold leading-5 text-ink">{hotel.name}</div>
              <div className="mt-[26px] text-[10px] leading-[15px] text-muted">License holder</div>
              <div className="mt-[5px] text-[13px] font-medium leading-5 text-ink">{hotel.owner?.name || "—"}</div>
              <div className="mt-[19px] text-[11px] leading-[17px] text-muted">{hotel.tradeLicense?.number || "No license number"}</div>
              <div className="mt-[7px] text-[11px] leading-[17px] text-muted">
                {hotel.tradeLicense?.validUntil ? `Valid until ${formatLongDate(hotel.tradeLicense.validUntil)}` : "Expiry not given"}
              </div>
              {!hotel.tradeLicense?.documentUrl && <div className="mt-5 text-[9px] font-medium leading-[14px] text-muted">SAMPLE DOCUMENT</div>}
            </div>
            <div className="mt-[22px]">
              {hotel.tradeLicense?.documentUrl ? (
                <a href={hotel.tradeLicense.documentUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium leading-5 text-brand hover:underline">trade-license.pdf</a>
              ) : <div className="text-[13px] font-medium leading-5 text-ink">trade-license.pdf</div>}
              <div className="mt-[5px] text-[11px] leading-[17px] text-muted">
                {hotel.tradeLicense?.documentUrl ? "PDF document" : "PDF document · not uploaded yet"}
              </div>
            </div>
          </Section>

          {hotel.approvalStatus === "pending" ? (
            <section className="panel px-[23px] pb-4 pt-[17px]">
              <h3 className="text-[15px] font-semibold leading-[23px] text-ink">Review this application</h3>
              <p className="mt-1 text-[11px] leading-[17px] text-muted">Check the details before making a decision.</p>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <button className="btn-primary h-10" onClick={() => setDialog("approve")}>Approve</button>
                <button className="btn-danger h-10" onClick={() => setDialog("reject")}>Reject</button>
              </div>
            </section>
          ) : (
            <section className="panel px-[23px] pb-5 pt-[17px]">
              <h3 className="text-[15px] font-semibold leading-[23px] text-ink">Decision</h3>
              <p className="mt-1 text-[13px] leading-5 text-muted">
                {hotel.approvalStatus === "approved" ? "Approved" : "Rejected"} by {hotel.reviewedBy || "an administrator"} on {formatDate(hotel.reviewedAt)}.
              </p>
              {hotel.rejectionReason && (
                <p className="mt-3 rounded-[6px] bg-rejected-soft px-3 py-2 text-[13px] text-rejected">{hotel.rejectionReason}</p>
              )}
              {lastDecision && <p className="mt-3 text-[11px] text-muted">Recorded in the audit log.</p>}
              {hotel.approvalStatus === "approved" && (
                <p className="mt-3 text-[13px] text-muted">Travellers can now find it, and its manager can publish rooms.{" "}
                  <Link to={`/hotels/${hotel.slug}`} target="_blank" className="font-semibold text-brand hover:underline">View the guest page ↗</Link>
                </p>
              )}
            </section>
          )}
        </div>
      </div>

      <Dialog open={dialog === "approve"} onClose={close} labelledBy="approve-title">
        <div className="grid h-11 w-11 place-items-center rounded-[8px] bg-brand-soft text-2xl font-medium text-brand">✓</div>
        <h2 id="approve-title" className="mt-5 text-[23px] font-semibold leading-[35px] text-ink">Approve this hotel?</h2>
        <div className="mt-[9px] text-[15px] font-medium leading-[23px] text-ink">{hotel.name} · {hotel.applicationId}</div>
        <p className="mt-[9px] text-[13px] leading-5 text-muted">This hotel will be added to your verified hotel partners.</p>
        <p className="mt-[30px] text-xs leading-[18px] text-muted">You can find it under Verified Hotels after confirming.</p>
        <ErrorNote error={actionError} className="mt-4" />
        <div className="mt-[60px] flex justify-end gap-4">
          <button className="btn-secondary w-[132px] text-ink" onClick={close} disabled={busy}>Cancel</button>
          <button className="btn-primary w-[136px]" onClick={decide} disabled={busy} data-autofocus>{busy ? "Approving…" : "Confirm"}</button>
        </div>
      </Dialog>

      <Dialog open={dialog === "reject"} onClose={close} labelledBy="reject-title">
        <div className="grid h-11 w-11 place-items-center rounded-[8px] bg-rejected-soft text-2xl font-medium text-rejected">×</div>
        <h2 id="reject-title" className="mt-5 text-[23px] font-semibold leading-[35px] text-ink">Reject this application?</h2>
        <div className="mt-[9px] text-[15px] font-medium leading-[23px] text-ink">{hotel.name} · {hotel.applicationId}</div>
        <p className="mt-[9px] text-[13px] leading-5 text-muted">The owner will be notified with the reason below.</p>
        <label className="mt-9 block text-xs font-medium leading-[18px] text-ink" htmlFor="reject-reason">Reason for rejection</label>
        <textarea id="reject-reason" rows={4} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="Trade license is unclear. Please upload a readable copy."
          className="input mt-2 h-[104px] resize-none px-[13px] py-[13px] leading-5" />
        <p className="mt-3.5 text-[11px] leading-[17px] text-muted">The reason will be included in the owner’s notification.</p>
        <ErrorNote error={actionError} className="mt-4" />
        <div className="mt-[11px] flex justify-end gap-4">
          <button className="btn-secondary w-[132px] text-ink" onClick={close} disabled={busy}>Cancel</button>
          <button className="btn-danger w-[136px]" onClick={decide} disabled={busy || reason.trim().length < 5}>{busy ? "Rejecting…" : "Confirm"}</button>
        </div>
      </Dialog>
    </div>
  );
}
