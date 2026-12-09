// Small fetch wrapper for the GhurboDesh API. Throws an Error with the server's message on failure.
const BASE = import.meta.env.VITE_API_URL || "";

export const ADMIN_NAME = "Nusrat Jahan"; // until login is added

export async function api(path, { method = "GET", body, headers } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), "X-Admin-Name": ADMIN_NAME, ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Is the API running?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

export const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== "" && v !== null && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};
