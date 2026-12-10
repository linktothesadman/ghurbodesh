import { createContext, useContext, useEffect, useMemo, useState } from "react";

// Keeps the hotels a traveller picked for comparison (up to 3), saved across page reloads
export const MAX_COMPARE = 3;
const KEY = "ghurbodesh.compare";
const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(items)), [items]);

  const value = useMemo(() => ({
    items,
    has: (id) => items.some((h) => h._id === id),
    isFull: items.length >= MAX_COMPARE,
    toggle: (hotel) => setItems((cur) => {
      if (cur.some((h) => h._id === hotel._id)) return cur.filter((h) => h._id !== hotel._id);
      if (cur.length >= MAX_COMPARE) return cur;
      return [...cur, { _id: hotel._id, slug: hotel.slug, name: hotel.name }];
    }),
    remove: (id) => setItems((cur) => cur.filter((h) => h._id !== id)),
    clear: () => setItems([]),
  }), [items]);

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export const useCompare = () => useContext(CompareContext);
