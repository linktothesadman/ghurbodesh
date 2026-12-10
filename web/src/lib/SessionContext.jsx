import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getUserId, setUserId } from "./api";

// Who the traveller pages act as (until login exists) and their souvenir bag
const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [userId, setUser] = useState(getUserId);
  const [users, setUsers] = useState([]);
  const [cart, setCart] = useState({ items: [], itemCount: 0, subtotal: 0 });

  useEffect(() => {
    api("/api/users?role=traveller").then((d) => setUsers(d.users)).catch(() => {});
  }, []);

  const refreshCart = useCallback(() => api("/api/cart").then((d) => setCart(d.cart)).catch(() => {}), []);
  useEffect(() => { refreshCart(); }, [userId, refreshCart]);

  const switchUser = (id) => {
    setUserId(id);
    setUser(id);
  };
  const user = users.find((u) => u._id === userId || u.email === userId) || null;

  return (
    <SessionContext.Provider value={{ userId, user, users, switchUser, cart, setCart, refreshCart }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
