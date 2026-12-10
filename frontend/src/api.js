const BASE = import.meta.env.VITE_API_URL || '';

export const getToken = () => localStorage.getItem('gd_token');

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }

  if (res.status === 401 && !path.startsWith('/api/auth/login')) {
    localStorage.removeItem('gd_token');
    localStorage.removeItem('gd_user');
    window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}
