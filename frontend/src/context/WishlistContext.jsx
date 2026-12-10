import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);
export const useWishlist = () => useContext(WishlistContext);

const keyOf = (type, id) => `${type}:${id}`;

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [keys, setKeys] = useState(new Set());
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const data = await api('/api/wishlist');
    setItems(data.items);
    setKeys(new Set(data.items.map((i) => keyOf(i.item_type, i.item_id))));
  }, []);

  useEffect(() => {
    if (user?.role === 'traveler') {
      setLoading(true);
      load().catch(() => {}).finally(() => setLoading(false));
    } else {
      setItems([]);
      setKeys(new Set());
    }
  }, [user, load]);

  const isSaved = (type, id) => keys.has(keyOf(type, id));

  // Optimistic update: flip the heart instantly, sync with the server in the background.
  async function toggle(type, id) {
    const k = keyOf(type, id);
    const wasSaved = keys.has(k);
    setKeys((prev) => {
      const next = new Set(prev);
      wasSaved ? next.delete(k) : next.add(k);
      return next;
    });
    if (wasSaved) setItems((prev) => prev.filter((i) => keyOf(i.item_type, i.item_id) !== k));

    try {
      if (wasSaved) await api(`/api/wishlist/${type}/${id}`, { method: 'DELETE' });
      else {
        await api('/api/wishlist', { method: 'POST', body: { item_type: type, item_id: id } });
        await load(); // pull full details of the new item
      }
    } catch {
      await load().catch(() => {}); // roll back to the server's truth
    }
  }

  return (
    <WishlistContext.Provider value={{ items, loading, isSaved, toggle, count: items.length }}>
      {children}
    </WishlistContext.Provider>
  );
}
