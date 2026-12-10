import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import { useSession } from "./SessionContext";

// Wishlist & Destination Planner: the current traveller's saved hotels and heritage sites.
// Hearts flip at once (optimistic) and sync with the API in the background.
const WishlistContext = createContext(null);
const EMPTY = { count: 0, districtCount: 0, items: [], plan: [] };
const keyOf = (type, id) => `${type}:${id}`;

export function WishlistProvider({ children }) {
  const { userId } = useSession();
  const [wishlist, setWishlist] = useState(EMPTY);
  const [saved, setSaved] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const apply = useCallback((w) => {
    setWishlist(w);
    setSaved(new Set(w.items.map((i) => keyOf(i.itemType, i.itemId))));
  }, []);

  const reload = useCallback(() => {
    if (!userId) { apply(EMPTY); setLoading(false); return Promise.resolve(); }
    setLoading(true);
    return api("/api/wishlist")
      .then((d) => { apply(d.wishlist); setError(null); })
      .catch((err) => { apply(EMPTY); setError(err); })
      .finally(() => setLoading(false));
  }, [apply, userId]);
  useEffect(() => { reload(); }, [reload]);

  const isSaved = (type, id) => saved.has(keyOf(type, id));

  async function toggle(type, id) {
    const key = keyOf(type, id);
    const wasSaved = saved.has(key);
    setSaved((prev) => {
      const next = new Set(prev);
      if (wasSaved) next.delete(key); else next.add(key);
      return next;
    });
    setError(null);
    try {
      const d = wasSaved
        ? await api(`/api/wishlist/${type}/${id}`, { method: "DELETE" })
        : await api("/api/wishlist", { method: "POST", body: { itemType: type, itemId: id } });
      apply(d.wishlist);
    } catch (err) {
      setError(err);
      reload(); // roll back to what the server has
    }
  }

  return (
    <WishlistContext.Provider value={{ ...wishlist, loading, error, isSaved, toggle, reload }}>
      {children}
    </WishlistContext.Provider>
  );
}

export const useWishlist = () => useContext(WishlistContext);
