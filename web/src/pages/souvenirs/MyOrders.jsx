import { useLanguage } from "../../lib/LanguageContext";

import { Link } from "react-router-dom";
import { useApi } from "../../lib/useApi";
import { taka } from "../../lib/format";
import { Loading, ErrorNote } from "../../components/States";

export default function MyOrders() {
  const { t } = useLanguage();
  const list = useApi("/api/souvenir-orders");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-3xl font-semibold">{t("My orders")}</h1>
      <p className="text-muted">
        {t("Your TravelMart purchases.")}
      </p>
      {list.loading && <Loading />}
      <ErrorNote error={list.error} onRetry={list.reload}/>
      {list.data?.orders?.length === 0 && (
        <div className="card p-8">
          <p>{t("No TravelMart orders yet.")}</p>
          <Link to="/souvenirs"
            className="btn-primary mt-4 h-10 px-5">
            {t("Browse TravelMart")}
          </Link>
        </div>
      )}
      {(list.data?.orders || []).map(o => (
        <article key={o._id} className="card p-6 space-y-4">
          <div className="flex justify-between gap-3">
            <div>
              <h2 className="font-semibold break-all">{o.orderRef}</h2>
              <p className="text-sm text-muted">
                {new Date(o.createdAt).toLocaleDateString()}
              </p>
            </div>
            <span className={o.paymentStatus === "paid"
              ? "text-green-700 font-semibold"
              : "text-amber-700 font-semibold"}>
              {o.paymentStatus === "paid" ? t("PAID") : t(o.paymentStatus)}
            </span>
          </div>
          {o.items.map(i => (
            <div key={i.productId}
              className="flex justify-between text-sm">
              <span>{i.name} x {i.quantity}</span>
              <span>{taka(i.lineTotal)}</span>
            </div>
          ))}
          <div className="border-t border-line pt-3 flex justify-between font-bold">
            <span>{t("Total")}</span>
            <span>{taka(o.amount)}</span>
          </div>
          <p className="text-sm text-muted">
            {t("Delivery")}: {o.delivery.address}
          </p>
          {["paid", "pending"].includes(o.paymentStatus) && (
            <Link className="text-brand font-medium"
              to={"/souvenirs/checkout?order=" + o._id}>
              {o.paymentStatus === "paid"
                ? t("View receipt") : t("Check payment status")}
            </Link>
          )}
        </article>
      ))}
    </div>
  );
}
