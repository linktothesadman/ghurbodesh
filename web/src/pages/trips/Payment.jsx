import { useLanguage } from "../../lib/LanguageContext";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Icon from "../../components/Icon";
import { Loading, ErrorNote } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { formatDate, taka } from "../../lib/format";

const METHODS = [
  ["card", "Card"],
  ["mfs", "MFS"],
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
  mfs: "Test payment: OTP 123456 approves the payment; any other OTP is declined.",
  bank: "Test payment: an account number ending in 0000 has insufficient balance.",
};

// Demo Payment Gateway: pay for a hotel booking by card, mobile banking or bank
export default function Payment() {
  const { t } = useLanguage();
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { refreshCart, userId } = useSession();
  const summary = useApi(`/api/payment/summary/${bookingId}?u=${userId}`);
  // Card payments need a Stripe sandbox key in api/.env; without one only MFS and bank (built-in test gateway) are offered
  const options = useApi("/api/payment/options");
  const stripe = options.data?.stripe ?? false;
  const methods = METHODS.filter(([key]) => (options.data?.methods || ["mfs", "bank"]).includes(key));
  const [method, setMethod] = useState("mfs");
  useEffect(() => { if (options.data?.stripe) setMethod((m) => (m === "mfs" ? "card" : m)); }, [options.data]);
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
  const field = (k) => ({ value: form[method][k], onChange: set(k), className: "input mt-1", required: true, disabled: busy });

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

  const paymentLock = useRef(false);

  async function pay(e) {
    e.preventDefault();
    if (paymentLock.current) return;
    paymentLock.current = true;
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
      paymentLock.current = false;
      setBusy(false);
    }
  }

  if (summary.loading && !s) return <Loading />;
  if (summary.error) return <ErrorNote error={summary.error} onRetry={summary.reload} />;

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-sm text-muted">
        <Link to="/trips" className="hover:text-ink">My trips</Link><span>›</span><span className="font-medium text-ink">{t("Payment")}</span>
      </nav>

      {s.paymentStatus === "paid" ? (
        <div className="card p-8 text-center">
          <div className="text-lg font-semibold text-ink">{t("This booking is already paid")}</div>
          {s.transactionId && <Link to={`/receipts/${s.transactionId}`} className="btn-primary mt-4 h-10 px-5">{t("View receipt")}</Link>}
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
          <form className="card p-7" onSubmit={pay}>
            <h1 className="text-[22px] font-semibold text-ink">{t("Payment details")}</h1>
            <div className={`mt-5 grid ${methods.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-2 rounded-[8px] bg-panel p-1`} role="tablist">
              {methods.map(([key, label]) => (
                <button key={key} type="button" disabled={busy} role="tab" aria-selected={method === key} onClick={() => { setMethod(key); setDeclined(null); setError(null); }}
                  className={`h-10 rounded-[6px] text-sm font-semibold transition-colors ${method === key ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
                  {t(label)}
                </button>
              ))}
            </div>

            <p className="mt-5 font-medium text-indigo-600">
              {stripe ? "Powered by Stripe — Sandbox" : "Built-in test gateway"}
            </p>
            <p className="mt-2 text-xs text-muted">
              All payments are test transactions.
              {stripe ? " MFS and bank simulations use Stripe test cards." : " Card payments need a Stripe sandbox key; MFS and bank are approved by the test rules below."}
              {" "}Never enter real financial credentials.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4">
              {method === "card" && <p className="col-span-2 text-sm">Secure Stripe sandbox checkout. Enter test card details on Stripe. Room payment only; TravelMart items remain in your bag.</p>}
              {method === "mfs" && <>
                <label className="col-span-2"><span className="text-xs text-muted">{t("Operator")}</span>
                  <select {...field("operator")}>{OPERATORS.map((o) => <option key={o}>{o}</option>)}</select>
                </label>
                <label><span className="text-xs text-muted">{t("Mobile number")}</span><input {...field("number")} placeholder="01700000000" inputMode="numeric" /></label>
                <label><span className="text-xs text-muted">{t("OTP")}</span><input {...field("otp")} placeholder="123456" inputMode="numeric" maxLength={6} /></label>
              </>}
              {method === "bank" && <>
                <label className="col-span-2"><span className="text-xs text-muted">{t("Bank name")}</span><input {...field("bankName")} placeholder="Demo Bank" /></label>
                <label><span className="text-xs text-muted">{t("Account number")}</span><input {...field("accountNumber")} placeholder="1234567891" inputMode="numeric" /></label>
                <label><span className="text-xs text-muted">{t("Branch")}</span><input {...field("branch")} placeholder="Dhaka" /></label>
              </>}
            </div>

            <p className="mt-4 rounded-[6px] bg-info-soft px-3 py-2 text-xs text-info">{HINTS[method]}</p>

            {declined && (
              <div className="mt-4 rounded-[8px] border border-rejected/20 bg-rejected-soft px-4 py-3 text-sm text-rejected" role="alert">
                <div className="font-semibold">{declined.title || t("Payment declined")}</div>
                <div className="mt-0.5">{declined.reason}. Your booking is not paid yet – check the details and try again.</div>
                <div className="mt-1 text-xs opacity-80">Transaction {declined.transactionId}</div>
              </div>
            )}
            <ErrorNote error={error} className="mt-4" />

            <button className="btn-primary mt-6 h-12 w-full text-[15px]" disabled={busy}>
              {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> {t("Processing payment…")}</> : `${t("Pay")} ${taka(total)}`}
            </button>
          </form>

          <aside className="card p-7">
            <h2 className="text-[22px] font-semibold text-ink">{t("Summary")}</h2>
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
              <span className="text-[17px] font-semibold text-ink">{t("Total")}</span>
              <span className="text-[20px] font-semibold text-brand">BDT {total.toLocaleString("en-IN")}</span>
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted"><Icon name="card" size={16} /> Test payments only – no real money is charged.</div>
          </aside>
        </div>
      )}
    </div>
  );
}
