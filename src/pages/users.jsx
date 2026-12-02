import { useEffect, useState } from "react";
import { getJSON, request } from "../api.js";
import { Drawer, Err, Field, Loading, when } from "../ui.jsx";

const USERNAME_HINT = "3-32 characters: lowercase letters, digits, . _ -";
const USERNAME_RE = "[a-z0-9._\\-]{3,32}";

export function UsersPage({ me }) {
  const [users, setUsers] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(null);       // user, or {} for new

  const load = () => getJSON("/users").then(setUsers).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function remove(u) {
    if (!confirm(`Delete user "${u.username}"? They will be logged out. Their searches stay in history.`)) return;
    setErr("");
    try { await request(`/users/${u.id}`, { method: "DELETE" }); setUsers((o) => o.filter((x) => x.id !== u.id)); }
    catch (e) { setErr(e.message); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="mr-auto text-lg font-semibold">Users</h1>
        <button className="btn" onClick={() => setEditing({})}>Add user</button>
      </div>
      <p className="text-xs text-neutral-500">Every user can do everything: run searches, edit leads and manage users.</p>
      <Err msg={err} />
      {!users ? !err && <Loading /> : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left">
              <tr className="label"><th className="px-4 py-2">Username</th><th className="px-4 py-2">Created</th><th className="px-4 py-2">Last login</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium">{u.username}{u.id === me?.id && <span className="ml-2 text-xs text-neutral-400">(you)</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-neutral-500">{when(u.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-neutral-500">{u.last_login_at ? when(u.last_login_at) : "never"}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button className="btn-ghost" onClick={() => setEditing(u)}>Edit</button>
                      {u.id !== me?.id && <button className="btn-ghost text-red-600" onClick={() => remove(u)}>Delete</button>}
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
          <input className="input w-full" value={username} required pattern={USERNAME_RE} title={USERNAME_HINT} autoFocus
                 onChange={(e) => setUsername(e.target.value.toLowerCase())} />
        </Field>
        <Field label={isNew ? "Password" : "New password (leave empty to keep)"}>
          <input className="input w-full" type="password" value={password} required={isNew} minLength={8}
                 autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <p className="text-xs text-neutral-500">{USERNAME_HINT}. Passwords need at least 8 characters.</p>
        <Err msg={err} />
        <div className="flex gap-2 pt-2">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : isNew ? "Add user" : "Save"}</button>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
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
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          </div>
        </form>
      )}
    </Drawer>
  );
}
