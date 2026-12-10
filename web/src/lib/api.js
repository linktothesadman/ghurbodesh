// Small fetch wrapper for the GhurboDesh API. Throws an Error with the server's message on failure.
const BASE = import.meta.env.VITE_API_URL || "";

// Sign-in token (JWT) from /api/auth/login, kept in localStorage
const TOKEN_KEY = "ghurbodesh.token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = "GET", body, headers } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Is the API running?");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token && !path.startsWith("/api/auth/login")) {
    // token expired or the API restarted: sign out everywhere
    window.dispatchEvent(new CustomEvent("ghurbodesh:signed-out", { detail: data.message }));
  }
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

// Full URL for pages the API renders itself (e.g. the printable invoice), opened in a new tab
export const apiUrl = (path) => `${BASE}${path}${path.includes("?") ? "&" : "?"}token=${encodeURIComponent(getToken() || "")}`;
