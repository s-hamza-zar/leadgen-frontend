import { useCallback, useEffect, useRef, useState } from "react";
import { getJSON, getToken, request, setToken } from "./api.js";

const fmt = (n) => (n ?? 0).toLocaleString();
const pretty = (c) => c.replaceAll("_", " ");
const EXAMPLES = ["Dental clinics in Austin", "IT companies in Karachi", "Aesthetic clinics in UK"];

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  useEffect(() => {
    const out = () => setAuthed(false);
    window.addEventListener("logout", out);
    return () => window.removeEventListener("logout", out);
  }, []);
  return authed ? <Dashboard onLogout={() => { setToken(null); setAuthed(false); }} />
                : <Login onLogin={() => setAuthed(true)} />;
}

/* ---------------------------------------------------------------- login */
function Login({ onLogin }) {
  const [username, setU] = useState("admin");
  const [password, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const d = await getJSON("/auth/login", { method: "POST", body: { username, password } });
      setToken(d.token); onLogin();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
        <h1 className="text-lg font-semibold">LeadGen</h1>
        <input className="input w-full" placeholder="Username" value={username} onChange={(e) => setU(e.target.value)} />
        <input className="input w-full" type="password" placeholder="Password" autoFocus value={password} onChange={(e) => setP(e.target.value)} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------------- main page */
function Dashboard({ onLogout }) {
  const [jobs, setJobs] = useState([]);
  const load = useCallback(() => getJSON("/jobs?limit=30").then((js) => setJobs(js.filter((j) => j.type === "search"))).catch(() => {}), []);
  const active = jobs.some((j) => j.status === "queued" || j.status === "running");

  useEffect(() => { load(); }, [load]);
  useEffect(() => {                                   // poll every 3s while a search runs
    if (!active) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [active, load]);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">LeadGen</h1>
        <button className="btn-ghost" onClick={onLogout}>Log out</button>
      </header>
      <SearchBox onStarted={load} />
      <History jobs={jobs} onChange={load} />
    </div>
  );
}

function SearchBox({ onStarted }) {
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const timer = useRef();

  // live preview of how the text is understood (debounced)
  useEffect(() => {
    clearTimeout(timer.current);
    setErr("");
    if (!/\s(in|at|near|around)\s+\S/i.test(q)) { setPreview(null); return; }
    timer.current = setTimeout(() => {
      getJSON(`/search/preview?q=${encodeURIComponent(q)}`).then(setPreview).catch((e) => { setPreview(null); setErr(e.message); });
    }, 400);
    return () => clearTimeout(timer.current);
  }, [q]);

  async function submit(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      await request("/search", { method: "POST", body: { query: q } });
      setQ(""); setPreview(null); onStarted();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-3">
      <form onSubmit={submit} className="flex gap-2">
        <input className="input h-11 flex-1 text-base" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
               placeholder="What and where? e.g. Dental clinics in Austin" />
        <button className="btn h-11" disabled={busy || !q.trim()}>{busy ? "Starting…" : "Get leads"}</button>
      </form>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {preview && !err && (
        <p className="text-sm text-neutral-500">
          Will search <b className="text-neutral-800">{preview.cats.map(pretty).join(", ")}</b> in{" "}
          <b className="text-neutral-800">{preview.place}</b>
          {preview.note && <span className="text-amber-600"> · {preview.note}</span>}
        </p>
      )}
      {!q && (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((x) => (
            <button key={x} className="rounded-full border border-neutral-200 px-3 py-1 text-xs text-neutral-600 hover:bg-neutral-100" onClick={() => setQ(x)}>{x}</button>
          ))}
        </div>
      )}
    </section>
  );
}

const BADGE = {
  queued: "bg-neutral-100 text-neutral-600", running: "bg-blue-50 text-blue-700",
  done: "bg-green-50 text-green-700", failed: "bg-red-50 text-red-700", cancelled: "bg-neutral-100 text-neutral-400",
};

function History({ jobs, onChange }) {
  const [err, setErr] = useState("");

  async function download(j) {
    setErr("");
    try {
      const res = await request(`/jobs/${j.id}/download`);
      const name = /filename="?([^"]+)"?/.exec(res.headers.get("content-disposition") || "")?.[1] || `leads_${j.id}.csv`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob()); a.download = name; a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { setErr(e.message); }
  }
  const cancel = (id) => request(`/jobs/${id}`, { method: "DELETE" }).then(onChange).catch((e) => setErr(e.message));

  if (!jobs.length) return <p className="text-sm text-neutral-400">Your searches will appear here.</p>;
  return (
    <section className="space-y-2">
      <h2 className="label">Your searches</h2>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200">
        {jobs.map((j) => (
          <li key={j.id} className="flex items-center gap-4 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{j.params.query}</div>
              <div className="truncate text-xs text-neutral-500">
                {j.status === "done" && `${fmt(j.result.rows)} businesses · ${j.result.area}`}
                {(j.status === "running" || j.status === "queued") && (j.progress || "waiting in queue…")}
                {j.status === "failed" && <span className="text-red-600">{j.error}</span>}
                {j.status === "cancelled" && "cancelled"}
              </div>
            </div>
            <span className={`rounded px-2 py-0.5 text-xs ${BADGE[j.status]}`}>{j.status}</span>
            {j.status === "done" && <button className="btn-ghost" onClick={() => download(j)}>Download CSV</button>}
            {j.status === "queued" && <button className="text-xs underline" onClick={() => cancel(j.id)}>cancel</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
