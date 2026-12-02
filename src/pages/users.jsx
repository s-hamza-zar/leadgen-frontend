import { useEffect, useState } from "react";
import { getJSON, request } from "../api.js";
import { Drawer, Err, Field, Icon, Loading, NoAccess, PageHeader, WithCopy, ask, when } from "../ui.jsx";

const USERNAME_HINT = "3-32 characters: lowercase letters, digits, . _ -";
const USERNAME_RE = "[a-z0-9._\\-]{3,32}";

export const Avatar = ({ name, className = "h-8 w-8 text-xs" }) => (
  <span className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 uppercase ${className}`}>
    {(name || "?").slice(0, 2)}
  </span>
);

export function UsersPage({ me, onMeChanged }) {
  const [users, setUsers] = useState(null);
  const [err, setErr] = useState("");
  const [denied, setDenied] = useState(false);       // a 403 from /users means "not an admin"
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState(null);         // {mode: "add" | "rename" | "reset", user}

  const fail = (e) => (e.status === 403 ? setDenied(true) : setErr(e.message));
  useEffect(() => { getJSON("/users").then(setUsers).catch(fail); }, []);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(""), 5000); return () => clearTimeout(t); }, [notice]);

  async function remove(u) {
    const ok = await ask({ title: `Delete ${u.username}?`, message: "They will be signed out and can't log in again. Their searches stay in history.", confirm: "Delete user" });
    if (!ok) return;
    setErr(""); setNotice("");
    try {
      await request(`/users/${u.id}`, { method: "DELETE" });
      setUsers((o) => o.filter((x) => x.id !== u.id));
      setNotice(`${u.username} was deleted.`);
    } catch (e) { fail(e); }
  }

  function saved(u, mode) {
    setUsers((o) => (mode === "add" ? [...o, u] : o.map((x) => (x.id === u.id ? u : x))));
    if (u.id === me?.id) onMeChanged?.(u);
    setNotice(mode === "add" ? `${u.username} was added.` : mode === "rename" ? `Renamed to ${u.username}.` : `Password for ${u.username} was reset.`);
    setDialog(null);
  }
  const open = (mode, user) => { setNotice(""); setErr(""); setDialog({ mode, user }); };

  if (denied) return <NoAccess />;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Users" subtitle="Only admins can see this page. New users are normal users: they can run searches and work with leads.">
        <button className="btn" onClick={() => open("add", {})}><Icon name="plus" className="h-4 w-4" />Add user</button>
      </PageHeader>
      <Err msg={err} />
      {notice && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <Icon name="check" className="h-4 w-4" />{notice}
        </p>
      )}
      {!users ? !err && <Loading /> : (
        <div className="table-wrap">
          <table className="w-full text-sm">
            <thead><tr><th>User</th><th className="hidden sm:table-cell">Created</th><th className="hidden sm:table-cell">Last login</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.username} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-medium">{u.username}</span>
                          {u.is_admin && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-medium text-white">Admin</span>}
                          {u.id === me?.id && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">you</span>}
                        </div>
                        <div className="text-xs text-slate-500 sm:hidden">Last login: {u.last_login_at ? when(u.last_login_at) : "never"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 sm:table-cell">{when(u.created_at)}</td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 sm:table-cell">{u.last_login_at ? when(u.last_login_at) : "never"}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button className="btn-ghost" onClick={() => open("rename", u)}>Rename</button>
                      <button className="btn-ghost" onClick={() => open("reset", u)} title="Reset password" aria-label={`Reset password for ${u.username}`}>
                        <Icon name="lock" className="h-4 w-4" /><span className="hidden sm:inline">Reset password</span>
                      </button>
                      {u.id !== me?.id && (
                        <button className="btn-ghost px-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                onClick={() => remove(u)} title="Delete" aria-label={`Delete ${u.username}`}>
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dialog && <UserDialog {...dialog} onClose={() => setDialog(null)} onSaved={saved} onDenied={() => setDenied(true)} />}
    </div>
  );
}

const TITLES = { add: "Add user", rename: "Rename user", reset: "Reset password" };

function UserDialog({ mode, user, onClose, onSaved, onDenied }) {
  const [username, setUsername] = useState(user.username || "");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const askName = mode !== "reset", askPass = mode !== "rename";

  async function save(e) {
    e.preventDefault(); setErr("");
    if (mode === "rename" && username === user.username) return onClose();
    const body = {};
    if (askName) body.username = username;
    if (askPass) body.password = password;
    setBusy(true);
    try {
      const u = await getJSON(mode === "add" ? "/users" : `/users/${user.id}`, { method: mode === "add" ? "POST" : "PATCH", body });
      onSaved(u, mode);
    } catch (e) {
      if (e.status === 403) return onDenied();
      setErr(e.message); setBusy(false);
    }
  }

  return (
    <Drawer title={mode === "add" ? TITLES.add : `${TITLES[mode]}: ${user.username}`} onClose={onClose} center>
      <form onSubmit={save} className="space-y-3">
        {askName && (
          <Field label={mode === "rename" ? "New username" : "Username"}>
            <WithCopy value={username}>
              <input className="input w-full pr-10" value={username} required pattern={USERNAME_RE} title={USERNAME_HINT} autoFocus
                     autoCapitalize="none" onChange={(e) => setUsername(e.target.value.toLowerCase())} />
            </WithCopy>
          </Field>
        )}
        {askPass && (
          <Field label={mode === "reset" ? "New password" : "Password"}>
            <input className="input w-full" type="password" value={password} required minLength={8} autoFocus={!askName}
                   autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
          </Field>
        )}
        <p className="text-xs text-slate-500">
          {askName && `Username: ${USERNAME_HINT}. `}{askPass && "Password: at least 8 characters."}
          {mode === "reset" && " Tell the user their new password; they can change it from their account menu."}
        </p>
        <Err msg={err} />
        <div className="flex gap-2 pt-2">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : mode === "add" ? "Add user" : mode === "rename" ? "Rename" : "Reset password"}</button>
          <button type="button" className="btn-ghost h-10" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Drawer>
  );
}

export function ChangePassword({ onClose }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault(); setErr("");
    if (next !== again) return setErr("The new passwords don't match");
    setBusy(true);
    try {
      await request("/auth/change-password", { method: "POST", body: { current_password: cur, new_password: next } });
      setDone(true);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <Drawer title="Change my password" onClose={onClose} center>
      {done ? (
        <div className="space-y-4">
          <p className="text-sm">Your password has been changed.</p>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-3">
          <Field label="Current password"><input className="input w-full" type="password" required autoFocus autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <Field label="New password"><input className="input w-full" type="password" required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Field label="New password again"><input className="input w-full" type="password" required minLength={8} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
          <Err msg={err} />
          <div className="flex gap-2 pt-2">
            <button className="btn" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
            <button type="button" className="btn-ghost h-10" onClick={onClose}>Cancel</button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
