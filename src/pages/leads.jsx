import { useCallback, useEffect, useState } from "react";
import { getCountries, getJSON, qs, request } from "../api.js";
import { Combobox, Drawer, Err, Field, Loading, catLabel, when } from "../ui.jsx";
import { LeadsTable } from "./searches.jsx";

export const STAGES = ["discovered", "new", "contacted", "interested", "won", "lost"];
const EMPTY = { country: "", city: "", category: "", stage: "", q: "", has_phone: "", has_email: "", has_website: "" };

function useCountries() {
  const [list, setList] = useState([]);
  useEffect(() => { getCountries().then(setList).catch(() => {}); }, []);
  return list;
}

const YesNo = ({ label, value, onChange }) => (
  <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">{label}: any</option>
    <option value="true">{label}: yes</option>
    <option value="false">{label}: no</option>
  </select>
);

export function LeadsPage() {
  const countries = useCountries();
  const [f, setF] = useState(EMPTY);
  const [items, setItems] = useState(null);
  const [next, setNext] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(null);       // lead, or {} for a new one
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const query = qs({ ...f, limit: 50 });

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      setItems(null); setErr("");
      getJSON(`/leads?${query}`)
        .then((d) => { if (live) { setItems(d.items); setNext(d.next_before_id); } })
        .catch((e) => live && setErr(e.message));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [query]);

  const loadMore = () => getJSON(`/leads?${query}&before_id=${next}`)
    .then((d) => { setItems((o) => [...o, ...d.items]); setNext(d.next_before_id); })
    .catch((e) => setErr(e.message));

  const fetchCats = useCallback((q) => getJSON(`/options/categories?${qs({ q })}`), []);
  const filtered = Object.values(f).some(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-semibold">Leads</h1>
        <button className="btn" onClick={() => setEditing({})}>Add lead</button>
      </div>

      <div className="card grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder="Name contains…" value={f.q} onChange={(e) => set("q")(e.target.value)} />
        <select className="input" value={f.country} onChange={(e) => set("country")(e.target.value)}>
          <option value="">All countries</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <input className="input" placeholder="City (exact)" value={f.city} onChange={(e) => set("city")(e.target.value)} />
        {f.category ? (
          <div className="input flex items-center justify-between gap-2">
            <span className="truncate">Category: {catLabel(f.category)}</span>
            <button className="text-neutral-400 hover:text-neutral-900" aria-label="Clear category" onClick={() => set("category")("")}>×</button>
          </div>
        ) : (
          <Combobox chevron placeholder="Category: any" fetchOptions={fetchCats} onPick={(o) => set("category")(o.id)} />
        )}
        <select className="input" value={f.stage} onChange={(e) => set("stage")(e.target.value)}>
          <option value="">All stages</option>
          {STAGES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <YesNo label="Phone" value={f.has_phone} onChange={set("has_phone")} />
        <YesNo label="Email" value={f.has_email} onChange={set("has_email")} />
        <YesNo label="Website" value={f.has_website} onChange={set("has_website")} />
        {filtered && <button className="text-left text-xs underline sm:col-span-2 lg:col-span-4" onClick={() => setF(EMPTY)}>Clear all filters</button>}
      </div>
      {f.q && !f.country && !f.category && !f.stage && (
        <p className="text-xs text-neutral-500">Tip: a name search alone scans every lead. Add a country or business type to make it faster.</p>
      )}

      <Err msg={err} />
      {items ? <LeadsTable items={items} onRow={setEditing} showStage /> : !err && <Loading />}
      {next != null && items && <button className="btn-ghost w-full" onClick={loadMore}>Load more</button>}

      {editing && (
        <LeadDrawer lead={editing} countries={countries} onClose={() => setEditing(null)}
          onSaved={(l, isNew) => { setItems((o) => (isNew ? [l, ...(o || [])] : o.map((x) => (x.id === l.id ? l : x)))); setEditing(null); }}
          onDeleted={(id) => { setItems((o) => o.filter((x) => x.id !== id)); setEditing(null); }} />
      )}
    </div>
  );
}

const FIELDS = ["name", "category", "phone", "email", "website", "social", "address", "city", "region", "country", "stage"];

function LeadDrawer({ lead, countries, onClose, onSaved, onDeleted }) {
  const isNew = lead.id == null;
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, lead[k] ?? (k === "stage" && isNew ? "new" : "")])));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      let body;
      if (isNew) body = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== ""));
      else body = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== (lead[k] ?? "")).map(([k, v]) => [k, v === "" ? null : v]));
      if (!isNew && !Object.keys(body).length) return onClose();
      const saved = await getJSON(isNew ? "/leads" : `/leads/${lead.id}`, { method: isNew ? "POST" : "PATCH", body });
      onSaved(saved, isNew);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  async function remove() {
    if (!confirm(`Delete "${lead.name}"? This can't be undone.`)) return;
    setBusy(true);
    try { await request(`/leads/${lead.id}`, { method: "DELETE" }); onDeleted(lead.id); }
    catch (e) { setErr(e.message); setBusy(false); }
  }

  const text = (k, label, props = {}) => (
    <Field label={label}><input className="input w-full" value={form[k]} onChange={set(k)} {...props} /></Field>
  );
  return (
    <Drawer title={isNew ? "Add lead" : "Edit lead"} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        {text("name", "Name", { required: true, autoFocus: isNew })}
        <Field label="Stage">
          <input className="input w-full" list="stages" value={form.stage} onChange={set("stage")} />
          <datalist id="stages">{STAGES.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        {text("category", "Category (id, e.g. dental_clinic)")}
        {text("phone", "Phone", { type: "tel" })}
        {text("email", "Email", { type: "email" })}
        {text("website", "Website")}
        {text("social", "Social")}
        {text("address", "Address")}
        <div className="grid grid-cols-2 gap-3">
          {text("city", "City")}
          {text("region", "Region")}
        </div>
        <Field label="Country">
          <select className="input w-full" value={form.country} onChange={set("country")}>
            <option value="">—</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            {form.country && !countries.some((c) => c.code === form.country) && <option value={form.country}>{form.country}</option>}
          </select>
        </Field>
        {!isNew && (
          <p className="text-xs text-neutral-500">
            Source: {lead.source || "—"}{lead.confidence != null && ` · confidence ${lead.confidence}`}
            {lead.lat != null && <> · <a className="underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${lead.lat}&mlon=${lead.lon}#map=17/${lead.lat}/${lead.lon}`}>map</a></>}
            <br />Added {when(lead.created_at)} · updated {when(lead.updated_at)}
          </p>
        )}
        <Err msg={err} />
        <div className="flex gap-2 pt-2">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : isNew ? "Add lead" : "Save"}</button>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          {!isNew && <button type="button" className="btn-ghost ml-auto text-red-600" disabled={busy} onClick={remove}>Delete</button>}
        </div>
      </form>
    </Drawer>
  );
}
