import { useLanguage } from "../../lib/LanguageContext";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../../components/Icon";
import SafeImage from "../../components/SafeImage";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api, qs } from "../../lib/api";
import { useSession } from "../../lib/SessionContext";
import { taka } from "../../lib/format";

const CATEGORIES = ["Bags & Luggage", "Travel Accessories", "Outdoor Equipment", "Electronics", "Personal Care", "Health & Daily Essentials"];

// TravelMart: browse travel essentials by category and manage a shopping bag
export default function Souvenirs() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const filters = { search: params.get("search") || "", category: params.get("category") || "", sort: params.get("sort") || "featured" };
  const setFilter = (k, v) => setParams(Object.fromEntries(Object.entries({ ...filters, [k]: v }).filter(([key, val]) => val && !(key === "sort" && val === "featured"))));
  const [search, setSearch] = useState(filters.search);

  const list = useApi(`/api/souvenirs${qs(filters)}`);
  const { cart, setCart } = useSession();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  async function change(request, id) {
    setBusy(id);
    setError(null);
    try {
      const d = await request();
      setCart(d.cart);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }
  const add = (p) => change(() => api("/api/cart/items", { method: "POST", body: { productId: p._id, quantity: 1 } }), p._id);
  const setQty = (i, quantity) => change(() => quantity < 1
    ? api(`/api/cart/items/${i.productId}`, { method: "DELETE" })
    : api(`/api/cart/items/${i.productId}`, { method: "PATCH", body: { quantity } }), i.productId);

  return (
    <div className="space-y-8">
      <section className="rounded-[12px] bg-brand px-10 py-12 text-white">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-white/70">TravelMart</div>
        <h1 className="mt-2 max-w-[620px] text-[34px] font-semibold leading-tight">{t("Gear up for your next adventure")}</h1>
        <p className="mt-3 max-w-[520px] text-[15px] text-white/80">{t("Discover travel bags, equipment, accessories and everyday essentials. Everything you need for a comfortable and memorable journey.")}</p>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <h2 className="text-[22px] font-semibold text-ink">{t("Shop travel essentials")}</h2>
          <div className="grid gap-3 md:grid-cols-[1fr_180px]">
            <form onSubmit={(e) => { e.preventDefault(); setFilter("search", search.trim()); }}>
              <input className="input" placeholder={t("Search travel products")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("Search TravelMart")} />
            </form>

            <select className="input" value={filters.sort} onChange={(e) => setFilter("sort", e.target.value)} aria-label="Sort">
              <option value="featured">{t("Sort: Featured")}</option>
              <option value="price_asc">{t("Price: low to high")}</option>
              <option value="price_desc">{t("Price: high to low")}</option>
              <option value="newest">{t("Newest")}</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            {["", ...CATEGORIES].map((c) => (
              <button key={c || "all"} onClick={() => setFilter("category", c)} aria-pressed={filters.category === c}
                className={`h-8 rounded-[6px] px-3.5 text-[13px] font-medium ${filters.category === c ? "bg-brand text-white" : "border border-line bg-surface text-ink-2 hover:bg-panel"}`}>
                {t(c || "All products")}
              </button>
            ))}
          </div>

          <ErrorNote error={error} />
          {list.loading && !list.data && <Loading />}
          <ErrorNote error={list.error} onRetry={list.reload} />
          {list.data && (list.data.products.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {list.data.products.map((p) => {
                const inBag = cart.items.find((i) => String(i.productId) === p._id)?.quantity || 0;
                return (
                  <article key={p._id} className="card flex flex-col overflow-hidden">
                    <div className="relative">
                      <SafeImage src={p.imageUrl} alt={p.name} className="h-44 w-full" icon="bag" />
                      <span className="absolute left-3 top-3 rounded-[5px] bg-surface/95 px-2 py-0.5 text-[11px] font-medium text-ink-2">{t(p.category)}</span>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-semibold text-ink">{p.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{p.description}</p>
                      <div className="mt-auto flex items-center justify-between pt-4">
                        <div>
                          <div className="font-semibold text-ink">{taka(p.price)}</div>
                          <div className="text-[11px] text-muted">{p.stock ? `${p.stock} ${t("in stock")}` : t("Sold out")}</div>
                        </div>
                        <button className="btn-primary h-9 px-3" disabled={!p.stock || inBag >= p.stock || busy === p._id} onClick={() => add(p)}>
                          {inBag ? `${t("In bag")} (${inBag})` : t("Add to bag")} <Icon name="plus" size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : <Empty title={t("No products found")}>{t("Try another search or category.")}</Empty>)}
        </div>

        <aside className="card sticky top-[96px] p-6">
          <div className="eyebrow">{t("TravelMart shopping")}</div>
          <h2 className="mt-1 text-[22px] font-semibold text-ink">{t("Your bag")}</h2>
          <div className="text-xs text-muted">{cart.itemCount} item{cart.itemCount === 1 ? "" : "s"} · Ready for your journey</div>
          <div className="mt-4 space-y-4 border-t border-line pt-4">
            {cart.items.length ? cart.items.map((i) => (
              <div key={i.productId} className="flex gap-3">
                <SafeImage src={i.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-[6px]" icon="bag" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-ink">{i.name}</div>
                  <div className="text-xs text-muted">{taka(i.price)}</div>
                  <div className="mt-1.5 inline-flex h-7 items-center rounded-[6px] border border-line text-sm">
                    <button className="w-7 text-muted hover:text-ink disabled:opacity-40" disabled={busy === i.productId} onClick={() => setQty(i, i.quantity - 1)} aria-label={`One less ${i.name}`}>−</button>
                    <span className="w-6 text-center">{i.quantity}</span>
                    <button className="w-7 text-muted hover:text-ink disabled:opacity-40" disabled={busy === i.productId || i.quantity >= i.stock} onClick={() => setQty(i, i.quantity + 1)} aria-label={`One more ${i.name}`}>+</button>
                  </div>
                </div>
                <div className="text-sm font-medium text-ink">{taka(i.lineTotal)}</div>
              </div>
            )) : <p className="text-sm text-muted">{t("Your bag is empty. Add your travel essentials.")}</p>}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <span className="text-sm text-muted">{t("Shopping subtotal")}</span>
            <span className="text-lg font-semibold text-ink">{taka(cart.subtotal)}</span>
          </div>
          <Link to="/souvenirs/checkout" className={`btn-primary mt-4 h-11 w-full ${cart.itemCount ? "" : "pointer-events-none opacity-50"}`} aria-disabled={!cart.itemCount}>
            {t("Continue to payment")} →
          </Link>
          <p className="mt-2 text-center text-[11px] text-muted">{t("Secure demo payment. No hotel booking required.")}</p>
        </aside>
      </div>
    </div>
  );
}
