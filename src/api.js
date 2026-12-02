// Backend URL: set VITE_API_URL (e.g. https://leadgen-api-hwsi.onrender.com). Empty = same origin (dev proxy).
const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const KEY = "leadgen_token";
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => { if (t) localStorage.setItem(KEY, t); else { localStorage.removeItem(KEY); localStorage.removeItem(UKEY); usage = null; } };

/* logged-in user {id, username, is_admin}: saved at login, refreshed from /auth/me when the app loads */
const UKEY = "leadgen_user";
export const getUser = () => { try { return JSON.parse(localStorage.getItem(UKEY)); } catch { return null; } };
export const setUser = (u) => (u ? localStorage.setItem(UKEY, JSON.stringify(u)) : localStorage.removeItem(UKEY));

/* "waking up the server" signal: free hosting sleeps when idle, so the first call can take ~30-60 s */
let slow = 0;
const slowSubs = new Set();
export const onSlow = (cb) => { slowSubs.add(cb); return () => slowSubs.delete(cb); };
const emitSlow = () => slowSubs.forEach((cb) => cb(slow > 0));

function errorText(d, status) {
  if (typeof d.detail === "string") return d.detail;
  if (Array.isArray(d.detail)) return d.detail.map((x) => `${x.loc?.at(-1) ?? ""}: ${x.msg}`).join("; ");
  return `Request failed (${status})`;
}

export async function request(path, { method = "GET", body } = {}) {
  const token = getToken();
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let flagged = false;
  const timer = setTimeout(() => { flagged = true; slow++; emitSlow(); }, 4000);
  let res;
  try {
    res = await fetch(API + "/api" + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
    if (flagged) { slow--; emitSlow(); }
  }

  if (res.status === 401 && path !== "/auth/login") {
    setToken(null);
    window.dispatchEvent(new Event("logout"));
    throw new Error("Session expired, please log in again");
  }
  if (!res.ok) {
    const err = new Error(errorText(await res.json().catch(() => ({})), res.status));
    err.status = res.status;
    throw err;
  }
  return res;
}

export const getJSON = async (path, opts) => (await request(path, opts)).json();

export function qs(params) {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== "" && v != null && p.set(k, v));
  return p.toString();
}

/* daily search allowance, shared by every component that shows it: {limit, used_today, remaining, resets_at} */
let usage = null;
const usageSubs = new Set();
export const getUsage = () => usage;
export const onUsage = (cb) => { usageSubs.add(cb); return () => usageSubs.delete(cb); };
export const refreshUsage = () => getJSON("/usage")
  .then((u) => { usage = u; usageSubs.forEach((cb) => cb(u)); })
  .catch(() => {});                                   // no usage info = no limit shown, nothing blocked

let countries;
export const getCountries = () =>
  (countries ??= getJSON("/options/countries").catch((e) => { countries = undefined; throw e; }));

export async function downloadJob(id) {
  const res = await request(`/jobs/${id}/download`);
  const name = /filename="?([^"]+)"?/.exec(res.headers.get("content-disposition") || "")?.[1] || `leads_${id}.csv`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
