import { useEffect, useState } from "react";
import { getJSON, request } from "../api.js";
import { Drawer, Err, Field, Icon, Loading, PageHeader, WithCopy, ask, when } from "../ui.jsx";

const USERNAME_HINT = "3-32 characters: lowercase letters, digits, . _ -";
const USERNAME_RE = "[a-z0-9._\\-]{3,32}";

export const Avatar = ({ name, className = "h-8 w-8 text-xs" }) => (
  <span className={`flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 uppercase ${className}`}>
    {(name || "?").slice(0, 2)}
  </span>
);

export function UsersPage({ me }) {
  const [users, setUsers] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(null);       // user, or {} for new

  const load = () => getJSON("/users").then(setUsers).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function remove(u) {
    const ok = await ask({ title: `Delete ${u.username}?`, message: "They will be signed out and can't log in again. Their searches stay in history.", confirm: "Delete user" });
    if (!ok) return;
    setErr("");
    try { await request(`/users/${u.id}`, { method: "DELETE" }); setUsers((o) => o.filter((x) => x.id !== u.id)); }
    catch (e) { setErr(e.message); }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Users" subtitle="Everyone here can run searches, edit leads and manage users.">
        <button className="btn" onClick={() => setEditing({})}><Icon name="plus" className="h-4 w-4" />Add user</button>
      </PageHeader>
      <Err msg={err} />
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
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">{u.username}</span>
                          {u.id === me?.id && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">you</span>}
                        </div>
                        <div className="text-xs text-slate-500 sm:hidden">Last login: {u.last_login_at ? when(u.last_login_at) : "never"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 sm:table-cell">{when(u.created_at)}</td>
                  <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 sm:table-cell">{u.last_login_at ? when(u.last_login_at) : "never"}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button className="btn-ghost" onClick={() => setEditing(u)}>Edit</button>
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
      {editing && (
        <UserDrawer user={editing} onClose={() => setEditing(null)}
          onSaved={(u, isNew) => { setUsers((o) => (isNew ? [...o, u] : o.map((x) => (x.id === u.id ? u : x)))); setEditing(null); }} />
      )}
    </div>
  );
}

function UserDrawer({ user, onClose, onSaved }) {
  const isNew = user.id == null;
  const [username, setUsername] = useState(user.username || "");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault(); setErr("");
    const body = {};
    if (isNew || username !== user.username) body.username = username;
    if (password) body.password = password;
    if (!Object.keys(body).length) return onClose();
    setBusy(true);
    try {
      const u = await getJSON(isNew ? "/users" : `/users/${user.id}`, { method: isNew ? "POST" : "PATCH", body });
      onSaved(u, isNew);
    } catch (e) { setErr(e.message); setBusy(false); }
  }

  return (
    <Drawer title={isNew ? "Add user" : `Edit ${user.username}`} onClose={onClose} center>
      <form onSubmit={save} className="space-y-3">
        <Field label="Username">
          <WithCopy value={username}>
            <input className="input w-full pr-10" value={username} required pattern={USERNAME_RE} title={USERNAME_HINT} autoFocus
                   onChange={(e) => setUsername(e.target.value.toLowerCase())} />
          </WithCopy>
        </Field>
        <Field label={isNew ? "Password" : "New password (leave empty to keep)"}>
          <input className="input w-full" type="password" value={password} required={isNew} minLength={8}
                 autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <p className="text-xs text-slate-500">{USERNAME_HINT}. Passwords need at least 8 characters.</p>
        <Err msg={err} />
        <div className="flex gap-2 pt-2">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : isNew ? "Add user" : "Save"}</button>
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
