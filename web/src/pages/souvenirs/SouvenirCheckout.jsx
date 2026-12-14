
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { taka } from "../../lib/format";

export default function SouvenirCheckout() {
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

  async function pay(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/api/souvenir-orders/start", {
        method: "POST",
        body: form
      });
      window.location.href = result.url;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (order) return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="card p-8">
        <div className="text-3xl text-green-700 font-bold">
          Payment successful
        </div>
        <p className="mt-2 text-muted">
          Your souvenir order has been confirmed.
        </p>
        <div className="mt-6 border-y border-line py-4 space-y-2">
          <p>Order ID: {order.orderRef}</p>
          <p>Payment status: PAID</p>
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
          <span>Total paid</span>
          <span>{taka(order.amount)}</span>
        </div>
        <p className="mt-4 text-sm text-muted">
          Order confirmation is available in your inbox.
        </p>
        <button className="btn-primary mt-5 h-10 px-5"
          onClick={() => window.print()}>
          Print / Save receipt
        </button>
      </div>
      <div className="flex gap-4">
        <Link to="/souvenirs" className="btn-primary px-5 h-10">
          Continue shopping
        </Link>
        <Link to="/orders" className="btn-secondary px-5 h-10">
          My orders
        </Link>
      </div>
    </div>
  );

  if (orderId) return (
    <div className="card mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-bold">Verifying payment</h1>
      <p className="mt-4">{busy ? "Please wait..." : error}</p>
      {!busy && (
        <button className="btn-primary mt-4 px-5 h-10"
          onClick={verify}>Retry verification</button>
      )}
      <Link to="/orders" className="block mt-4 text-brand">
        View my orders
      </Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/souvenirs" className="text-brand">
        Back to souvenirs
      </Link>
      <h1 className="text-3xl font-semibold text-ink">
        Souvenir checkout
      </h1>
      <p className="text-muted">
        Shop local crafts without booking a hotel.
      </p>
      {params.get("cancel") && (
        <p className="text-amber-700">
          Payment cancelled. Your bag is still saved.
        </p>
      )}
      {error && <p className="text-red-600">{error}</p>}
      <form onSubmit={pay}
        className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="card p-6 space-y-5">
          <h2 className="text-xl font-semibold">
            Delivery information
          </h2>
          <label className="block space-y-2">
            <span>Full name</span>
            <input className="input w-full" required
              value={form.name}
              onChange={e => setForm({...form, name:e.target.value})}/>
          </label>
          <label className="block space-y-2">
            <span>Phone number</span>
            <input className="input w-full" type="tel" required
              placeholder="01XXXXXXXXX"
              value={form.phone}
              onChange={e => setForm({...form, phone:e.target.value})}/>
          </label>
          <label className="block space-y-2">
            <span>Delivery address</span>
            <textarea className="input w-full min-h-[100px]"
              required placeholder="House, road, area and district"
              value={form.address}
              onChange={e => setForm({...form, address:e.target.value})}/>
          </label>
          <div className="rounded-lg bg-panel p-4">
            <div className="font-semibold">Stripe card payment</div>
            <p className="text-sm text-muted mt-1">
              Secure sandbox checkout. No real money is charged.
            </p>
          </div>
        </section>
        <aside className="card p-6 space-y-4">
          <h2 className="text-xl font-semibold">Order summary</h2>
          {cart.items.map(i => (
            <div key={i.productId}
              className="flex justify-between gap-3 text-sm">
              <span>{i.name} x {i.quantity}</span>
              <span>{taka(i.lineTotal)}</span>
            </div>
          ))}
          <div className="border-t border-line pt-4 flex justify-between">
            <span>Delivery</span>
            <span className="text-green-700">Free</span>
          </div>
          <div className="border-t border-line pt-4 flex justify-between font-bold text-lg">
            <span>Total payable</span>
            <span>{taka(cart.subtotal)}</span>
          </div>
          <button type="submit"
            disabled={busy || !cart.itemCount}
            className="btn-primary h-12 w-full">
            {busy ? "Please wait..." : "Pay " + taka(cart.subtotal)}
          </button>
          <p className="text-xs text-center text-muted">
            Secure payment powered by Stripe
          </p>
        </aside>
      </form>
    </div>
  );
}
