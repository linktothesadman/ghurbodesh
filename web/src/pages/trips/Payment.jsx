import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { formatDate, taka } from "../../lib/format";

const METHODS = [
  ["card", "Stripe card"],
  ["mfs", "Mobile banking"],
  ["bank", "Bank"],
];
const OPERATORS = ["bKash", "Nagad", "Rocket", "Upay"];
const START = {
  card: { cardholderName: "", cardNumber: "", expiry: "", cvv: "" },
  mfs: { operator: "bKash", number: "", otp: "" },
  bank: { bankName: "", accountNumber: "", branch: "" },
};
const HINTS = {
  card: "Stripe test mode: use 4242 4242 4242 4242. No real money is charged.",
  mfs: "Demo gateway: OTP 123456 approves the payment; any other OTP is declined.",
  bank: "Demo gateway: an account number ending in 0000 has insufficient balance.",
};

// Demo Payment Gateway: pay for a booking by card, mobile banking or bank, optionally with the souvenir bag
export default function Payment() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { refreshCart, userId } = useSession();
  const summary = useApi(`/api/payment/summary/${bookingId}?u=${userId}`);
  const [method, setMethod] = useState("card");
  const [form, setForm] = useState(START);
  const [withBag, setWithBag] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [declined, setDeclined] = useState(null);

  const s = summary.data;
  const bag = s?.bag || { items: [], total: 0 };
  const includeBag = false;
  const total = (s?.total || 0) + (includeBag ? bag.total : 0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [method]: { ...f[method], [k]: e.target.value } }));
  const field = (k) => ({ value: form[method][k], onChange: set(k), className: "input mt-1", required: true });

  async function verifyStripe() {
    setBusy(true);
    try {
      const res = await api("/api/payment/stripe/verify", { method: "POST", body: { bookingId } });
      navigate(`/receipts/${res.receipt.transactionId}`, { replace: true, state: { justPaid: true } });
    } catch (err) { setError(err); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("stripe") === "success") verifyStripe();
  }, [bookingId]);

  async function pay(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDeclined(null);
    try {
      if (method === "card") {
        const checkout = await api("/api/payment/stripe/start", { method: "POST", body: { bookingId } });
        if (checkout.verify) await verifyStripe();
        else window.location.assign(checkout.url);
        return;
      }
      const res = await api("/api/payment/checkout", { method: "POST", body: { bookingId: s.bookingId, method, includeSouvenirs: includeBag, ...form[method] } });
      refreshCart();
      navigate(`/receipts/${res.receipt.transactionId}`, { state: { justPaid: true } });
    } catch (err) {
      if (err.status === 402) setDeclined(err.data);
      else setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (summary.loading && !s) return <Loading />;
  if (summary.error) return <ErrorNote error={summary.error} onRetry={summary.reload} />;

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-sm text-muted">
        <Link to="/trips" className="hover:text-ink">My trips</Link><span>›</span><span className="font-medium text-ink">Payment</span>
      </nav>

      {s.paymentStatus === "paid" ? (
        <div className="card p-8 text-center">
          <div className="text-lg font-semibold text-ink">This booking is already paid</div>
          {s.transactionId && <Link to={`/receipts/${s.transactionId}`} className="btn-primary mt-4 h-10 px-5">View receipt</Link>}
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
          <form className="card p-7" onSubmit={pay}>
            <h1 className="text-[22px] font-semibold text-ink">Payment details</h1>
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-[8px] bg-panel p-1" role="tablist">
              {METHODS.map(([key, label]) => (
                <button key={key} type="button" role="tab" aria-selected={method === key} onClick={() => { setMethod(key); setDeclined(null); setError(null); }}
                  className={`h-10 rounded-[6px] text-sm font-semibold transition-colors ${method === key ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4">
              {method === "card" && <p className="col-span-2 text-sm">Secure Stripe sandbox checkout. Enter test card details on Stripe. Room payment only; souvenirs remain in your bag.</p>}
              {method === "mfs" && <>
                <label className="col-span-2"><span className="text-xs text-muted">Operator</span>
                  <select {...field("operator")}>{OPERATORS.map((o) => <option key={o}>{o}</option>)}</select>
                </label>
                <label><span className="text-xs text-muted">Mobile number</span><input {...field("number")} placeholder="01711000001" inputMode="numeric" /></label>
                <label><span className="text-xs text-muted">OTP</span><input {...field("otp")} placeholder="6 digits" inputMode="numeric" maxLength={6} /></label>
              </>}
              {method === "bank" && <>
                <label className="col-span-2"><span className="text-xs text-muted">Bank name</span><input {...field("bankName")} placeholder="Sonali Bank" /></label>
                <label><span className="text-xs text-muted">Account number</span><input {...field("accountNumber")} placeholder="8 to 20 digits" inputMode="numeric" /></label>
                <label><span className="text-xs text-muted">Branch</span><input {...field("branch")} placeholder="Motijheel" /></label>
              </>}
            </div>

            <p className="mt-4 rounded-[6px] bg-info-soft px-3 py-2 text-xs text-info">{HINTS[method]}</p>

            {declined && (
              <div className="mt-4 rounded-[8px] border border-rejected/20 bg-rejected-soft px-4 py-3 text-sm text-rejected" role="alert">
                <div className="font-semibold">{declined.title || "Payment declined"}</div>
                <div className="mt-0.5">{declined.reason}. Your booking is not paid yet – check the details and try again.</div>
                <div className="mt-1 text-xs opacity-80">Transaction {declined.transactionId}</div>
              </div>
            )}
            <ErrorNote error={error} className="mt-4" />

            <button className="btn-primary mt-6 h-12 w-full text-[15px]" disabled={busy}>
              {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Processing payment…</> : `Pay ${taka(total)}`}
            </button>
          </form>

          <aside className="card p-7">
            <h2 className="text-[22px] font-semibold text-ink">Summary</h2>
            <div className="mt-2 text-[13px] text-muted">
              {s.hotel.name} · {s.roomType}<br />
              {formatDate(s.checkInDate)} – {formatDate(s.checkOutDate)} · {s.nights} night{s.nights > 1 ? "s" : ""}
            </div>
            <div className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
              {s.items.map((i, n) => (
                <div key={n} className="flex justify-between gap-4">
                  <span className="text-ink-2">{n === 0 ? `${i.qty} night${i.qty > 1 ? "s" : ""} × ${taka(i.rate)}` : i.description.replace("Souvenir: ", "")}</span>
                  <span className="text-ink">{taka(i.amount)}</span>
                </div>
              ))}
              {includeBag && bag.items.map((i) => (
                <div key={i.productId} className="flex justify-between gap-4">
                  <span className="text-ink-2">{i.name}{i.quantity > 1 ? ` × ${i.quantity}` : ""}</span>
                  <span className="text-ink">{taka(i.amount)}</span>
                </div>
              ))}
            </div>
            {false && (
              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-[8px] bg-panel p-3 text-[13px] text-ink-2">
                <input type="checkbox" className="mt-0.5 accent-[var(--color-brand)]" checked={withBag} onChange={(e) => setWithBag(e.target.checked)} />
                <span><span className="font-semibold text-ink">Add souvenirs from your bag</span><br />{bag.items.length} item{bag.items.length > 1 ? "s" : ""} · {taka(bag.total)}, collected at the hotel</span>
              </label>
            )}
            <div className="mt-5 flex items-center justify-between border-t border-line pt-5">
              <span className="text-[17px] font-semibold text-ink">Total</span>
              <span className="text-[20px] font-semibold text-brand">BDT {total.toLocaleString("en-IN")}</span>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted"><Icon name="card" size={16} /> Test payments only – no real money is charged.</div>
          </aside>
        </div>
      )}
    </div>
  );
}
