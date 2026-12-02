import { useCallback, useEffect, useRef, useState } from "react";
import { getJSON, getToken, request, setToken } from "./api.js";

const fmt = (n) => (n ?? 0).toLocaleString();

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
      <SearchForm onStarted={load} />
      <History jobs={jobs} onChange={load} />
    </div>
  );
}

/* type-ahead: fetches options as you type, click to pick */
function Combobox({ placeholder, fetchOptions, onPick, disabled }) {
  const [text, setText] = useState("");
  const [opts, setOpts] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef();

  useEffect(() => {
    if (!open) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchOptions(text).then(setOpts).catch(() => setOpts([])), 200);
    return () => clearTimeout(timer.current);
  }, [text, open, fetchOptions]);

  return (
    <div className="relative">
      <input className="input w-full" placeholder={placeholder} value={text} disabled={disabled}
             onChange={(e) => { setText(e.target.value); setOpen(true); }}
             onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && opts.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-md border border-neutral-200 bg-white py-1 text-sm shadow-sm">
          {opts.map((o) => (
            <li key={o.id}>
              <button type="button" className="flex w-full justify-between px-3 py-1.5 text-left hover:bg-neutral-100"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { onPick(o); setText(""); setOpen(false); }}>
                <span>{o.label}</span>
                {o.type === "region" && <span className="text-xs text-neutral-400">whole state</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SearchForm({ onStarted }) {
  const [countries, setCountries] = useState([]);
  const [country, setCountry] = useState("US");
  const [place, setPlace] = useState(null);           // {id, label} or null = whole country
  const [cats, setCats] = useState([]);               // [{id, label}]
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { getJSON("/options/countries").then(setCountries).catch((e) => setErr(e.message)); }, []);
  const c = countries.find((x) => x.code === country);
  const fetchPlaces = useCallback((q) => getJSON(`/options/places?country=${country}&q=${encodeURIComponent(q)}`), [country]);
  const fetchCats = useCallback((q) => getJSON(`/options/categories?q=${encodeURIComponent(q)}`)
    .then((list) => list.filter((o) => !cats.some((x) => x.id === o.id))), [cats]);

  const ready = cats.length > 0 && (place || c?.whole_country);

  async function submit(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      await request("/search", { method: "POST", body: { country, place_id: place?.id || null, categories: cats.map((x) => x.id) } });
      setCats([]); onStarted();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className="label self-center">Country</label>
        <select className="input" value={country} onChange={(e) => { setCountry(e.target.value); setPlace(null); }}>
          {countries.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
        </select>

        <label className="label self-center">City or state</label>
        {place ? (
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-neutral-100 px-3 py-1.5 text-sm">{place.label}</span>
            <button type="button" className="text-xs underline" onClick={() => setPlace(null)}>change</button>
          </div>
        ) : (
          <Combobox key={country} fetchOptions={fetchPlaces} onPick={setPlace}
                    placeholder={c?.whole_country ? `Type a city or state, or leave empty for all of ${c.name}` : "Type a city or state, e.g. Austin"} />
        )}

        <label className="label self-center">Business type</label>
        <div className="space-y-2">
          <Combobox fetchOptions={fetchCats} onPick={(o) => setCats((s) => [...s, o])} disabled={cats.length >= 10}
                    placeholder="Type e.g. dental, salon, plumbing, IT" />
          {cats.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {cats.map((x) => (
                <span key={x.id} className="flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-xs">
                  {x.label}
                  <button type="button" className="text-neutral-400 hover:text-neutral-900" onClick={() => setCats((s) => s.filter((y) => y.id !== x.id))}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex items-center justify-between">
        <p className="text-xs text-neutral-500">
          {ready ? `Will find: ${cats.map((x) => x.label).join(", ")} in ${place ? place.label : c?.name}` : "Pick a place and at least one business type"}
        </p>
        <button className="btn" disabled={!ready || busy}>{busy ? "Starting…" : "Get leads"}</button>
      </div>
    </form>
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
