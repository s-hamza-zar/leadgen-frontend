import { useEffect, useRef, useState } from "react";
import { getJSON, getToken, onSlow, request, setToken } from "./api.js";
import { Err } from "./ui.jsx";
import { HomePage } from "./pages/home.jsx";
import { JobResultsPage, NewSearchPage, SearchesPage } from "./pages/searches.jsx";
import { LeadsPage } from "./pages/leads.jsx";
import { ChangePassword, UsersPage } from "./pages/users.jsx";

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  useEffect(() => {
    request("/health").catch(() => {});              // wake the free-tier server as early as possible
    const out = () => setAuthed(false);
    window.addEventListener("logout", out);
    return () => window.removeEventListener("logout", out);
  }, []);
  return (
    <>
      <WakingBanner />
      {authed ? <Shell onLogout={() => { setToken(null); setAuthed(false); }} />
              : <Login onLogin={() => setAuthed(true)} />}
    </>
  );
}

function WakingBanner() {
  const [slow, setSlow] = useState(false);
  useEffect(() => onSlow(setSlow), []);
  if (!slow) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      Waking up the server… the first request after a quiet period can take up to a minute.
    </div>
  );
}

function useRoute() {
  const read = () => window.location.hash.replace(/^#/, "") || "/";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const f = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return route;
}

/* ---------------------------------------------------------------- login */
function Login({ onLogin }) {
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const d = await getJSON("/auth/login", { method: "POST", body: { username: username.trim().toLowerCase(), password } });
      setToken(d.token); onLogin();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
        <h1 className="text-lg font-semibold">LeadGen</h1>
        <input className="input w-full" placeholder="Username" autoFocus autoComplete="username" autoCapitalize="none"
               value={username} onChange={(e) => setU(e.target.value)} />
        <input className="input w-full" type="password" placeholder="Password" autoComplete="current-password"
               value={password} onChange={(e) => setP(e.target.value)} />
        <Err msg={err} />
        <button className="btn w-full" disabled={busy || !username || !password}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------------- shell */
const NAV = [["/", "Home"], ["/search", "New search"], ["/searches", "Searches"], ["/leads", "Leads"], ["/users", "Users"]];

function Shell({ onLogout }) {
  const route = useRoute();
  const [me, setMe] = useState(null);
  useEffect(() => { getJSON("/auth/me").then(setMe).catch(() => {}); }, []);

  const jobMatch = /^\/searches\/(\d+)$/.exec(route);
  let page;
  if (jobMatch) page = <JobResultsPage id={jobMatch[1]} />;
  else if (route === "/search") page = <NewSearchPage />;
  else if (route === "/searches") page = <SearchesPage />;
  else if (route === "/leads") page = <LeadsPage />;
  else if (route === "/users") page = <UsersPage me={me} />;
  else page = <HomePage />;

  const section = jobMatch ? "/searches" : route;
  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <a href="#/" className="font-semibold">LeadGen</a>
          <nav className="flex flex-1 gap-1 overflow-x-auto text-sm">
            {NAV.map(([path, label]) => (
              <a key={path} href={`#${path}`}
                 className={`whitespace-nowrap rounded-md px-3 py-1.5 ${section === path ? "bg-neutral-100 font-medium" : "text-neutral-500 hover:text-neutral-900"}`}>
                {label}
              </a>
            ))}
          </nav>
          <AccountMenu me={me} onLogout={onLogout} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{page}</main>
    </div>
  );
}

function AccountMenu({ me, onLogout }) {
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const ref = useRef();
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost max-w-40 truncate" onClick={() => setOpen((o) => !o)}>{me?.username || "Account"} ▾</button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-48 rounded-md border border-neutral-200 bg-white py-1 text-sm shadow-sm">
          <button className="block w-full px-3 py-2 text-left hover:bg-neutral-100" onClick={() => { setChanging(true); setOpen(false); }}>Change my password</button>
          <button className="block w-full px-3 py-2 text-left hover:bg-neutral-100" onClick={onLogout}>Log out</button>
        </div>
      )}
      {changing && <ChangePassword onClose={() => setChanging(false)} />}
    </div>
  );
}
