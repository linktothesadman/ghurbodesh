// Small fetch wrapper for the GhurboDesh API. Throws an Error with the server's message on failure.
const BASE = import.meta.env.VITE_API_URL || "";

export const ADMIN_NAME = "Nusrat Jahan"; // until login is added

// Demo traveller the site acts as until login is added (picked in the top bar, kept in localStorage)
const USER_KEY = "ghurbodesh.userId";
export const getUserId = () => localStorage.getItem(USER_KEY) || "rahim@example.com";
export const setUserId = (id) => localStorage.setItem(USER_KEY, id);

export async function api(path, { method = "GET", body, headers } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), "X-Admin-Name": ADMIN_NAME, "X-User-Id": getUserId(), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Is the API running?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== "" && v !== null && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

// Full URL for pages the API renders itself (e.g. the printable invoice)
export const apiUrl = (path) => `${BASE}${path}${path.includes("?") ? "&" : "?"}user_id=${encodeURIComponent(getUserId())}`;
