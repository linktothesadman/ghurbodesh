import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";

// The signed-in account (JWT sign-in) and the traveller's TravelMart shopping bag
const SessionContext = createContext(null);
const EMPTY_CART = { items: [], itemCount: 0, subtotal: 0 };

export const ROLE_LABELS = { traveller: "Traveller", hotel_manager: "Hotel manager", frontdesk: "Front desk", merchant: "Merchant", admin: "Tourism Board admin" };
export const STAFF_ROLES = ["frontdesk", "hotel_manager", "admin"];

// Where each role lands after signing in
export const homeFor = (user) => ({ admin: "/admin", frontdesk: "/frontdesk", hotel_manager: "/manage/rooms" })[user?.role] || "/hotels";

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [notice, setNotice] = useState(null); // e.g. "Your session has expired"
  const [signedOut, setSignedOut] = useState(false); // signed out on purpose: don't return to the last page
  const [cart, setCart] = useState(EMPTY_CART);

  // Restore the session from a saved token
  useEffect(() => {
    if (!getToken()) return;
    api("/api/auth/me").then((d) => setUser(d.user)).catch(() => setToken(null)).finally(() => setChecking(false));
  }, []);

  // signOut() from the menu; signOut("reason") when the session ends by itself
  const signOut = useCallback((message) => {
    setSignedOut(!message);
    setToken(null);
    setUser(null);
    setCart(EMPTY_CART);
    setNotice(message || null);
  }, []);
  useEffect(() => {
    const onExpired = (e) => signOut(e.detail || "Please sign in again");
    window.addEventListener("ghurbodesh:signed-out", onExpired);
    return () => window.removeEventListener("ghurbodesh:signed-out", onExpired);
  }, [signOut]);

  const start = (d) => {
    setToken(d.token);
    setUser(d.user);
    setNotice(null);
    setSignedOut(false);
    return d.user;
  };
  const login = (email, password) => api("/api/auth/login", { method: "POST", body: { email, password } }).then(start);
  const register = (form) => api("/api/auth/register", { method: "POST", body: form }).then(start);

  const refreshCart = useCallback(() => api("/api/cart").then((d) => setCart(d.cart)).catch(() => {}), []);
  useEffect(() => { if (user) refreshCart(); }, [user, refreshCart]);

  return (
    <SessionContext.Provider value={{ user, setUser, userId: user?._id || "", checking, notice, signedOut, login, register, signOut, cart, setCart, refreshCart }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
