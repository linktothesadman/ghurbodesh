import { useLanguage } from "../../lib/LanguageContext";

import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { taka } from "../../lib/format";

export default function SouvenirCheckout() {
  const { t } = useLanguage();
  const { user, cart, setCart } = useSession();
  const [params] = useSearchParams();
  const orderId = params.get("order");
  const [form, setForm] = useState({
    name: user?.name || "",
    phone: "",
    address: ""
  });
  const [busy, setBusy] = useState(Boolean(orderId));
  const [error, setError] = useState("");
  const [method, setMethod] = useState("card");
  const [credentials, setCredentials] = useState({
    operator: "bKash",
    number: "",
    otp: "",
    bankName: "",
    accountNumber: "",
    branch: ""
  });

  const paymentField = (key) => ({
    value: credentials[key],
    onChange: e => setCredentials(c => ({
      ...c, [key]: e.target.value
    })),
    className: "input w-full",
    required: true,
    disabled: busy
  });
  const [order, setOrder] = useState(null);

  async function verify() {
    setBusy(true);
    setError("");
    try {
      const result = await api("/api/souvenir-orders/verify", {
        method: "POST",
        body: { orderId }
      });
      setOrder(result.order);
      setCart(result.cart);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (orderId) verify();
  }, [orderId]);

  const paymentLock = useRef(false);

  async function pay(e) {
    e.preventDefault();
    if (paymentLock.current) return;
    paymentLock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api("/api/souvenir-orders/start", {
        method: "POST",
        body: {
          ...form,
          method,
          ...(method === "mfs" ? {
            operator: credentials.operator,
            number: credentials.number,
            otp: credentials.otp
          } : method === "bank" ? {
            bankName: credentials.bankName,
            accountNumber: credentials.accountNumber,
            branch: credentials.branch
          } : {})
        }
      });
      if (result.url) {
        window.location.href = result.url;
      } else if (result.orderId) {
        window.location.href =
          "/souvenirs/checkout?order=" + result.orderId;
      } else {
        throw new Error("Payment could not be started");
      }
    } catch (err) {
      paymentLock.current = false;
      setError(err.message);
      setBusy(false);
    }
  }

  if (order) return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="card p-8">
        <div className="text-3xl text-green-700 font-bold">
          {t("Payment successful")}
        </div>
        <p className="mt-2 text-muted">
          {t("Your TravelMart order has been confirmed.")}
        </p>
        <div className="mt-6 border-y border-line py-4 space-y-2">
          <p>Order ID: {order.orderRef}</p>
          <p>Payment status: PAID</p>
          <p>Provider: Stripe</p>
          <p>
            Method: {(order.paymentMethod || "card").toUpperCase()}
          </p>
          <p>Environment: Sandbox</p>
          <p>Customer: {order.delivery.name}</p>
          <p>Phone: {order.delivery.phone}</p>
          <p>Delivery address: {order.delivery.address}</p>
          <p className="break-all">
            Transaction: {order.transactionId}
          </p>
        </div>
        {order.items.map(i => (
          <div key={i.productId}
            className="flex justify-between py-3 border-b border-line">
            <span>{i.name} x {i.quantity}</span>
            <span>{taka(i.lineTotal)}</span>
          </div>
        ))}
        <div className="flex justify-between mt-5 text-xl font-bold">
          <span>{t("Total paid")}</span>
          <span>{taka(order.amount)}</span>
        </div>
        <p className="mt-4 text-sm text-muted">
          {t("Order confirmation is available in your inbox.")}
        </p>
        <button className="btn-primary mt-5 h-10 px-5"
          onClick={() => window.print()}>
          {t("Print / Save receipt")}
        </button>
      </div>
      <div className="flex gap-4">
        <Link to="/souvenirs" className="btn-primary px-5 h-10">
          {t("Continue shopping")}
        </Link>
        <Link to="/orders" className="btn-secondary px-5 h-10">
          My orders
        </Link>
      </div>
    </div>
  );

  if (orderId) return (
    <div className="card mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-bold">{t("Verifying payment")}</h1>
      <p className="mt-4">{busy ? t("Please wait...") : error}</p>
      {!busy && (
        <button className="btn-primary mt-4 px-5 h-10"
          onClick={verify}>{t("Retry verification")}</button>
      )}
      <Link to="/orders" className="block mt-4 text-brand">
        {t("View my orders")}
      </Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/souvenirs" className="text-brand">
        {t("Back to TravelMart")}
      </Link>
      <h1 className="text-3xl font-semibold text-ink">
        {t("TravelMart checkout")}
      </h1>
      <p className="text-muted">
        {t("Shop travel essentials without booking a hotel.")}
      </p>
      {params.get("cancel") && (
        <p className="text-amber-700">
          {t("Payment cancelled. Your bag is still saved.")}
        </p>
      )}
      {error && <p className="text-red-600">{error}</p>}
      <form onSubmit={pay}
        className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="card p-6 space-y-5">
          <h2 className="text-xl font-semibold">
            {t("Delivery information")}
          </h2>
          <label className="block space-y-2">
            <span>{t("Full name")}</span>
            <input className="input w-full" required
              value={form.name}
              onChange={e => setForm({...form, name:e.target.value})}/>
          </label>
          <label className="block space-y-2">
            <span>{t("Phone number")}</span>
            <input className="input w-full" type="tel" required
              placeholder="01XXXXXXXXX"
              value={form.phone}
              onChange={e => setForm({...form, phone:e.target.value})}/>
          </label>
          <label className="block space-y-2">
            <span>{t("Delivery address")}</span>
            <textarea className="input w-full min-h-[100px]"
              required placeholder={t("House, road, area and district")}
              value={form.address}
              onChange={e => setForm({...form, address:e.target.value})}/>
          </label>
          <div className="rounded-lg bg-panel p-4 space-y-4">
            <div className="font-semibold">{t("Payment method")}</div>

            <div className="grid grid-cols-3 gap-2">
              {[
                ["card", "Card"],
                ["mfs", "MFS"],
                ["bank", "Bank"]
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  disabled={busy}
                  onClick={() => setMethod(value)}
                  className={
                    "rounded-lg border p-3 font-medium " +
                    (method === value
                      ? "border-green-700 bg-green-50 text-green-800"
                      : "border-line")
                  }
                >
                  {t(label)}
                </button>
              ))}
            </div>

            <p className="font-medium text-indigo-600">
              Powered by Stripe — Sandbox
            </p>

            <p className="text-sm text-muted">
              {method === "card"
                ? t("Pay using Stripe hosted test checkout.")
                : method === "mfs"
                ? t("Simulated mobile financial service payment.")
                : t("Simulated local bank payment.")}
            </p>

            {method === "mfs" && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span>{t("MFS operator")}</span>
                  <select {...paymentField("operator")}>
                    {["bKash", "Nagad", "Rocket", "Upay"].map(o =>
                      <option key={o}>{o}</option>
                    )}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span>{t("Demo mobile number")}</span>
                  <input {...paymentField("number")}
                    placeholder="01700000000"
                    inputMode="numeric"
                    maxLength={11}/>
                </label>

                <label className="block space-y-1">
                  <span>{t("Demo OTP")}</span>
                  <input {...paymentField("otp")}
                    placeholder="123456"
                    inputMode="numeric"
                    maxLength={6}/>
                </label>

                <p className="text-xs text-muted">
                  Demo OTP 123456 approves payment.
                  Other six-digit OTPs are declined.
                </p>
              </div>
            )}

            {method === "bank" && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span>{t("Demo bank name")}</span>
                  <input {...paymentField("bankName")}
                    placeholder="Demo Bank"/>
                </label>

                <label className="block space-y-1">
                  <span>{t("Demo account number")}</span>
                  <input {...paymentField("accountNumber")}
                    placeholder="1234567891"
                    inputMode="numeric"
                    maxLength={20}/>
                </label>

                <label className="block space-y-1">
                  <span>{t("Demo branch")}</span>
                  <input {...paymentField("branch")}
                    placeholder="Dhaka"/>
                </label>

                <p className="text-xs text-muted">
                  Demo accounts ending in 0000 are declined.
                </p>
              </div>
            )}

            <p className="text-xs text-muted">
              All payments are test transactions.
              MFS and bank simulations use Stripe test cards.
              No real money or financial credentials are required.
            </p>
          </div>
        </section>
        <aside className="card p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t("Order summary")}</h2>
          {cart.items.map(i => (
            <div key={i.productId}
              className="flex justify-between gap-3 text-sm">
              <span>{i.name} x {i.quantity}</span>
              <span>{taka(i.lineTotal)}</span>
            </div>
          ))}
          <div className="border-t border-line pt-4 flex justify-between">
            <span>{t("Delivery")}</span>
            <span className="text-green-700">{t("Free")}</span>
          </div>
          <div className="border-t border-line pt-4 flex justify-between font-bold text-lg">
            <span>{t("Total payable")}</span>
            <span>{taka(cart.subtotal)}</span>
          </div>
          <button type="submit"
            disabled={busy || !cart.itemCount}
            className="btn-primary h-12 w-full">
            {busy ? t("Please wait...") : t("Pay") + " " + taka(cart.subtotal)}
          </button>
          <p className="text-xs text-center text-muted">
            {t("Secure payment powered by Stripe")}
          </p>
        </aside>
      </form>
    </div>
  );
}
