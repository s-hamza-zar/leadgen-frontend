// Backend URL: set VITE_API_URL in Vercel (e.g. https://leadgen-api.onrender.com). Empty = same origin (dev proxy).
const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const KEY = "leadgen_token";
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

export async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(API + "/api" + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && path !== "/auth/login") {
    setToken(null);
    window.dispatchEvent(new Event("logout"));
    throw new Error("Session expired, please log in again");
  }
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(typeof d.detail === "string" ? d.detail : `Request failed (${res.status})`);
  }
  return res;
}

export const getJSON = async (path, opts) => (await request(path, opts)).json();

export function qs(params) {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== "" && v != null && p.set(k, v));
  return p.toString();
}
