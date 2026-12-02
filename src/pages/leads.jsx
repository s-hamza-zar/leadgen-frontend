import { useCallback, useEffect, useState } from "react";
import { getCountries, getJSON, qs, request } from "../api.js";
import { Combobox, CopyButton, Drawer, Err, Field, Icon, Loading, PageHeader, Select, WithCopy, ask, catLabel, when } from "../ui.jsx";
import { LeadsTable } from "./searches.jsx";

export const STAGES = ["discovered", "new", "contacted", "interested", "won", "lost"];
const EMPTY = { country: "", city: "", category: "", stage: "", q: "", has_phone: "", has_email: "", has_website: "" };
const YESNO = [{ value: "", label: "Any" }, { value: "true", label: "Yes" }, { value: "false", label: "No" }];
const STAGE_OPTS = [{ value: "", label: "Any" }, ...STAGES.map((s) => ({ value: s, label: s }))];

function useCountries() {
  const [list, setList] = useState([]);
  useEffect(() => { getCountries().then(setList).catch(() => {}); }, []);
  return list;
}

export function LeadsPage() {
  const countries = useCountries();
  const [f, setF] = useState(EMPTY);
  const [items, setItems] = useState(null);
  const [next, setNext] = useState(null);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(null);       // lead, or {} for a new one
  const [showFilters, setShowFilters] = useState(false); // phones: filters folded away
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
  const active = Object.values(f).filter(Boolean).length;
  const countryOpts = [{ value: "", label: "Any" }, ...countries.map((c) => ({ value: c.code, label: c.name }))];

  return (
    <div className="space-y-6">
      <PageHeader title="Leads" subtitle="All businesses found by searches or added by hand. Tap a lead to edit it.">
        <button className="btn" onClick={() => setEditing({})}><Icon name="plus" className="h-4 w-4" />Add lead</button>
      </PageHeader>

      <div className="card space-y-3 p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input w-full pl-9" placeholder="Name contains…" value={f.q} onChange={(e) => set("q")(e.target.value)} />
            </div>
            <button type="button" className={`btn-ghost h-10 sm:hidden ${showFilters || active - (f.q ? 1 : 0) ? "border-brand-200 bg-brand-50 text-brand-700" : ""}`}
                    aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}>
              <Icon name="filter" className="h-4 w-4" />Filters{active - (f.q ? 1 : 0) > 0 && ` (${active - (f.q ? 1 : 0)})`}
            </button>
          </div>
          <div className={showFilters ? "contents" : "hidden sm:contents"}>
          <Select prefix="Country" value={f.country} onChange={set("country")} options={countryOpts} />
          <input className="input" placeholder="City (exact match)" value={f.city} onChange={(e) => set("city")(e.target.value)} />
          {f.category ? (
            <div className="input flex items-center justify-between gap-2 border-brand-200 bg-brand-50/50">
              <span className="truncate"><span className="text-slate-500">Category: </span><span className="capitalize">{catLabel(f.category)}</span></span>
              <button className="rounded p-0.5 text-slate-400 hover:bg-brand-100 hover:text-ink" aria-label="Clear category" onClick={() => set("category")("")}>
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Combobox chevron placeholder="Category: Any" fetchOptions={fetchCats} onPick={(o) => set("category")(o.id)} />
          )}
          <Select prefix="Stage" value={f.stage} onChange={set("stage")} options={STAGE_OPTS} />
          <Select prefix="Phone" value={f.has_phone} onChange={set("has_phone")} options={YESNO} />
          <Select prefix="Email" value={f.has_email} onChange={set("has_email")} options={YESNO} />
          <Select prefix="Website" value={f.has_website} onChange={set("has_website")} options={YESNO} />
          </div>
        </div>
        {active > 0 && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">{active} filter{active > 1 ? "s" : ""} applied</span>
            <button className="font-medium text-brand-600 hover:underline" onClick={() => setF(EMPTY)}>Clear all</button>
          </div>
        )}
      </div>
      {f.q && !f.country && !f.category && !f.stage && (
        <p className="text-xs text-slate-500">Tip: a name search alone scans every lead. Add a country or category to make it faster.</p>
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
  const setVal = (k) => (v) => setForm((s) => ({ ...s, [k]: v }));
  const set = (k) => (e) => setVal(k)(e.target.value);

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
    const ok = await ask({ title: "Delete this lead?", message: `"${lead.name}" will be permanently removed from Leads. This can't be undone.`, confirm: "Delete lead" });
    if (!ok) return;
    setBusy(true);
    try { await request(`/leads/${lead.id}`, { method: "DELETE" }); onDeleted(lead.id); }
    catch (e) { setErr(e.message); setBusy(false); }
  }

  const text = (k, label, props = {}) => (
    <Field label={label}>
      <WithCopy value={form[k]}><input className="input w-full pr-10" value={form[k]} onChange={set(k)} {...props} /></WithCopy>
    </Field>
  );
  const pick = (k, label, options) => (
    <Field label={label}>
      <WithCopy value={form[k] ? options.find((o) => o.value === form[k])?.label || form[k] : ""} right="right-8">
        <Select value={form[k]} onChange={setVal(k)} options={options} buttonClassName={form[k] ? "pr-16" : ""} />
      </WithCopy>
    </Field>
  );
  const countryName = (code) => countries.find((c) => c.code === code)?.name || code;
  const card = [
    form.name, form.category && catLabel(form.category), form.phone && `Phone: ${form.phone}`, form.email && `Email: ${form.email}`,
    form.website && `Website: ${form.website}`, form.social && `Social: ${form.social}`, form.address,
    [form.city, form.region, form.country && countryName(form.country)].filter(Boolean).join(", "),
  ].filter(Boolean).join("\n");
  const countryOpts = [{ value: "", label: "—" }, ...countries.map((c) => ({ value: c.code, label: c.name }))];
  if (form.country && !countries.some((c) => c.code === form.country)) countryOpts.push({ value: form.country, label: form.country });
  const stageOpts = STAGES.map((s) => ({ value: s, label: s }));
  if (form.stage && !STAGES.includes(form.stage)) stageOpts.push({ value: form.stage, label: form.stage });

  return (
    <Drawer title={isNew ? "Add lead" : "Edit lead"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {!isNew && (
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Copy name, contact details and address in one go
            <span className="flex items-center gap-1 font-medium text-slate-700">Copy all<CopyButton value={card} label="Copy all details" /></span>
          </div>
        )}
        {text("name", "Name", { required: true, autoFocus: isNew })}
        {pick("stage", "Stage", stageOpts)}
        {text("category", "Category id (e.g. dental_clinic)")}
        <div className="grid grid-cols-2 gap-3">
          {text("phone", "Phone", { type: "tel" })}
          {text("email", "Email", { type: "email" })}
        </div>
        {text("website", "Website")}
        {text("social", "Social")}
        {text("address", "Address")}
        <div className="grid grid-cols-2 gap-3">
          {text("city", "City")}
          {text("region", "Region")}
        </div>
        {pick("country", "Country", countryOpts)}
        {!isNew && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
            Source: {lead.source || "—"}{lead.confidence != null && ` · confidence ${lead.confidence}`}
            {lead.lat != null && <> · <a className="font-medium text-brand-600 hover:underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${lead.lat}&mlon=${lead.lon}#map=17/${lead.lat}/${lead.lon}`}>view on map</a></>}
            <br />Added {when(lead.created_at)} · updated {when(lead.updated_at)}
          </div>
        )}
        <Err msg={err} />
        <div className="flex gap-2 border-t border-slate-100 pt-4">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : isNew ? "Add lead" : "Save changes"}</button>
          <button type="button" className="btn-ghost h-10" onClick={onClose}>Cancel</button>
          {!isNew && (
            <button type="button" className="btn-ghost ml-auto h-10 text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700" disabled={busy} onClick={remove}>
              <Icon name="trash" className="h-4 w-4" />Delete
            </button>
          )}
        </div>
      </form>
    </Drawer>
  );
}
