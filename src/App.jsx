import { useEffect, useState } from "react";
import { getJSON, getToken, getUser, onSlow, request, setToken, setUser } from "./api.js";
import { Brand, ConfirmHost, Err, Icon, Loading, NoAccess, ask } from "./ui.jsx";
import { HomePage } from "./pages/home.jsx";
import { JobResultsPage, SearchesPage } from "./pages/searches.jsx";
import { LeadsPage } from "./pages/leads.jsx";
import { HowItWorksPage } from "./pages/how.jsx";
import { Avatar, ChangePassword, UsersPage } from "./pages/users.jsx";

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
      <ConfirmHost />
    </>
  );
}

function WakingBanner() {
  const [slow, setSlow] = useState(false);
  useEffect(() => onSlow(setSlow), []);
  if (!slow) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-amber-300 border-t-amber-700" />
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
      setToken(d.token); setUser(d.user); onLogin();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-900 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <Brand light />
        <div className="relative space-y-4">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight text-white">Find local business leads<br />in under a minute.</h2>
          <p className="max-w-md text-brand-100/80">Pick a city and a business type. Get names, phones, emails and websites, ready to download as CSV.</p>
        </div>
        <p className="relative text-sm text-brand-200/60">© {new Date().getFullYear()} LeadGen</p>
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-6">
          <div className="lg:hidden"><Brand /></div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-slate-500">Welcome back. Enter your details to continue.</p>
          </div>
          <div className="space-y-3">
            <input className="input w-full" placeholder="Username" autoFocus autoComplete="username" autoCapitalize="none"
                   value={username} onChange={(e) => setU(e.target.value)} />
            <input className="input w-full" type="password" placeholder="Password" autoComplete="current-password"
                   value={password} onChange={(e) => setP(e.target.value)} />
          </div>
          <Err msg={err} />
          <button className="btn w-full" disabled={busy || !username || !password}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- shell */
const NAV = [
  ["/", "Home", "home"],
  ["/searches", "Searches", "clock"],
  ["/leads", "Leads", "list"],
  ["/users", "Users", "users", { admin: true }],
  ["/how-it-works", "How it works", "question"],
];

function Shell({ onLogout }) {
  const route = useRoute();
  const [me, setMe] = useState(getUser);              // {id, username, is_admin}
  const [menu, setMenu] = useState(false);            // mobile sidebar
  useEffect(() => { getJSON("/auth/me").then((u) => { setMe(u); setUser(u); }).catch(() => {}); }, []);
  const updateMe = (u) => setMe((m) => { const n = { ...m, ...u }; setUser(n); return n; });
  useEffect(() => setMenu(false), [route]);

  const jobMatch = /^\/searches\/(\d+)$/.exec(route);
  let page;
  if (jobMatch) page = <JobResultsPage id={jobMatch[1]} />;
  else if (route === "/searches" || route === "/search") page = <SearchesPage />;
  else if (route === "/leads") page = <LeadsPage />;
  else if (route === "/users") page = me?.is_admin ? <UsersPage me={me} onMeChanged={updateMe} /> : me ? <NoAccess /> : <Loading />;
  else if (route === "/how-it-works") page = <HowItWorksPage />;
  else page = <HomePage me={me} />;

  const section = jobMatch || route === "/search" ? "/searches" : route;
  const sidebar = <Sidebar section={section} me={me} onLogout={onLogout} />;
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {menu && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMenu(false)} />
          <aside className="relative w-64 shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100" onClick={() => setMenu(true)} aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <a href="#/"><Brand /></a>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 pt-6 pb-24 sm:px-6 sm:py-8 lg:px-8">{page}</main>
      </div>
    </div>
  );
}

function Sidebar({ section, me, onLogout }) {
  const [changing, setChanging] = useState(false);
  async function logout() {
    if (await ask({ title: "Log out?", message: "You'll need your username and password to sign back in.", confirm: "Log out", danger: false, icon: "logout" })) onLogout();
  }
  return (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <a href="#/" className="flex h-16 items-center px-6"><Brand /></a>
      <nav className="flex-1 space-y-1 px-3 py-4">
        <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Menu</div>
        {NAV.filter(([, , , o]) => !o?.admin || me?.is_admin).map(([path, label, icon]) => {
          const on = section === path;
          return (
            <a key={path} href={`#${path}`}
               className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${on ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`}>
              <Icon name={icon} className={`h-5 w-5 ${on ? "text-brand-600" : "text-slate-400"}`} />
              {label}
            </a>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 px-3 py-2">
          <Avatar name={me?.username} className="h-9 w-9 text-sm" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{me?.username || "…"}</div>
            <div className="text-xs text-slate-400">{me?.is_admin ? "Admin" : "Signed in"}</div>
          </div>
        </div>
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-ink" onClick={() => setChanging(true)}>
          <Icon name="lock" className="h-5 w-5 text-slate-400" />Change password
        </button>
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-ink" onClick={logout}>
          <Icon name="logout" className="h-5 w-5 text-slate-400" />Log out
        </button>
      </div>
      {changing && <ChangePassword onClose={() => setChanging(false)} />}
    </div>
  );
}
