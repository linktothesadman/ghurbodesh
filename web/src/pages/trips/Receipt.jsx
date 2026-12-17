import { useLanguage } from "../../lib/LanguageContext";
import { Link, useLocation, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { apiUrl } from "../../lib/api";
import { formatDate, taka } from "../../lib/format";

// Payment receipt with a link to the printable invoice
export default function Receipt() {
  const { t } = useLanguage();
  const { txnId } = useParams();
  const { state } = useLocation();
  const { data, error, loading, reload } = useApi(`/api/payment/receipt/${txnId}`);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNote error={error} onRetry={reload} />;
  const r = data.receipt;

  return (
    <div className="mx-auto max-w-[680px] space-y-6">
      <nav className="flex items-center gap-2 text-sm text-muted">
        <Link to="/trips" className="hover:text-ink">My trips</Link><span>›</span><span className="font-medium text-ink">{t("Receipt")}</span>
      </nav>

      {state?.justPaid && r.bookingStatus !== "cancelled" && !r.cancellationPending && (
        <div className="flex items-center gap-3 rounded-[8px] border border-brand/20 bg-brand-soft px-5 py-4 text-brand" role="status">
          <Icon name="check" size={22} strokeWidth={2.2} />
          <div><div className="font-semibold">{t("Payment successful")}</div><div className="text-sm">Your booking is paid and a receipt was sent to {r.guestEmail}.</div></div>
        </div>
      )}

      <div className="card p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[22px] font-bold text-brand">GhurboDesh</div>
            <div className="text-xs text-muted">National Tourism Platform, Bangladesh</div>
          </div>
          <div className="text-right text-xs text-muted">
            <div className="text-sm font-semibold text-ink">{t("Receipt")}</div>
            No: {r.invoiceNo}<br />Date: {formatDate(r.date)}
          </div>
        </div>

        <div className="mt-6 text-sm"><span className="text-muted">{t("Billed to")}</span> <span className="font-semibold text-ink">{r.guestName}</span></div>

        <table className="mt-4 w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs uppercase text-muted">
            <th className="py-2 font-semibold">{t("Description")}</th><th className="py-2 font-semibold">{t("Qty")}</th><th className="py-2 font-semibold">{t("Rate")}</th><th className="py-2 text-right font-semibold">{t("Amount")}</th>
          </tr></thead>
          <tbody>{r.items.map((i, n) => (
            <tr key={n} className="border-b border-line-soft"><td className="py-3 pr-3 text-ink-2">{i.description}</td><td>{i.qty}</td><td>{taka(i.rate)}</td><td className="text-right text-ink">{taka(i.amount)}</td></tr>
          ))}</tbody>
        </table>

        <div className="mt-5 flex items-center justify-end gap-3">
          <span className="rounded-[5px] bg-verified-soft px-2.5 py-1 text-xs font-semibold text-verified">{r.bookingStatus === "cancelled" ? t("ORIGINALLY PAID") : t("PAID")}</span>
          <span className="text-[22px] font-semibold text-ink">BDT {r.total.toLocaleString("en-IN")}</span>
        </div>

        <div className="mt-6 grid gap-1 text-xs text-muted">
          {r.provider === "stripe" && (
              <>
                <div>Provider: Stripe</div>
                {r.demo && (
                  <>
                    <div>Environment: Sandbox</div>

                  </>
                )}
                {r.stripePaymentIntent?.startsWith("pi_") && (
                  <div className="break-all">
                    Stripe PaymentIntent: {r.stripePaymentIntent}
                  </div>
                )}
              </>
            )}
            <div>Transaction ID: <span className="text-ink-2">{r.transactionId}</span></div>
          <div>Method: <span className="text-ink-2">{r.method.toUpperCase()} ({r.paymentReference})</span></div>
          <div>Booking: <span className="text-ink-2">{r.bookingRef} · {r.hotel}</span></div>
        </div>

        <div className="mt-6 rounded-[8px] bg-panel px-5 py-4 text-sm text-ink-2">
          {r.bookingStatus === "cancelled" ? (
            <div className="space-y-2">
              <div className="font-semibold text-ink">{t("Booking cancelled")}</div>
              {r.cancellation && (
                <>
                  <div>{t("Refund")}: {taka(r.cancellation.refundAmount)}</div>
                  <div>{t("Refund status")}: {r.cancellation.refundStatus}</div>
                  <div>{t("Cancellation charge")}: {taka(r.cancellation.cancellationCharge)}</div>
                  {r.cancellation.stripeRefundId && (
                    <div className="break-all text-xs">
                      Stripe refund: {r.cancellation.stripeRefundId}
                    </div>
                  )}
                </>
              )}
              <div>{t("Your check-in OTP is no longer valid.")}</div>
            </div>
          ) : r.cancellationPending ? (
            <div>{t("Cancellation under review. Check-in is disabled.")}</div>
          ) : (
            <div>{t("Your check-in OTP is sent by email and expires after 10 minutes. Request a new OTP from My trips.")}</div>
          )}
        </div>

        <div className="mt-6 flex gap-3">
          <a href={apiUrl(`/api/payment/invoice/${r.transactionId}`)} target="_blank" rel="noreferrer" className="btn-primary h-10 px-5"><Icon name="print" size={16} /> {t("Print invoice")}</a>
          <Link to="/trips" className="btn-secondary h-10 px-5">{t("Back to my trips")}</Link>
        </div>
      </div>
    </div>
  );
}
