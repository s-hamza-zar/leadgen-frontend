import { useCallback, useEffect, useState } from "react";
import { downloadJob, getCountries, getJSON, qs, request } from "../api.js";
import { Badge, Combobox, Err, Loading, catLabel, fmt, go, when } from "../ui.jsx";

const isActive = (j) => j.status === "queued" || j.status === "running";

/* Loads /jobs newest-first with "load more" paging; polls every 3 s while any loaded job is queued/running. */
export function useJobs(filters, limit = 50) {
  const [jobs, setJobs] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [err, setErr] = useState("");
  const page = useCallback((before) => getJSON(`/jobs?${filters ? filters + "&" : ""}${qs({ limit, before_id: before })}`), [filters, limit]);

  useEffect(() => {
    let live = true;
    setJobs(null); setErr("");
    page().then((f) => { if (live) { setJobs(f); setHasMore(f.length === limit); } }).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [page, limit]);

  const refresh = useCallback(() => page().then((f) => setJobs((old) => {
    if (!old || f.length < limit) return f;               // first page is everything there is
    const minId = Math.min(...f.map((j) => j.id));
    return [...f, ...old.filter((j) => j.id < minId)];    // keep older pages already loaded
  })).catch(() => {}), [page, limit]);

  const active = !!jobs?.some(isActive);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [active, refresh]);

  const loadMore = () => page(jobs.at(-1).id)
    .then((p) => { setJobs((o) => [...o, ...p]); setHasMore(p.length === limit); })
    .catch((e) => setErr(e.message));
  const remove = (id) => setJobs((o) => o.filter((j) => j.id !== id));
  return { jobs, hasMore, err, loadMore, remove, refresh };
}

export function JobsTable({ jobs, onRemoved }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(null);

  async function download(id) {
    setErr(""); setBusy(id);
    try { await downloadJob(id); } catch (e) { setErr(e.message); } finally { setBusy(null); }
  }
  async function remove(j) {
    const msg = j.status === "queued" ? "Cancel this search?" : "Remove this search from history? The leads it found are kept.";
    if (!confirm(msg)) return;
    setErr("");
    try { await request(`/jobs/${j.id}`, { method: "DELETE" }); onRemoved(j.id); } catch (e) { setErr(e.message); }
  }

  if (!jobs.length) return <p className="py-6 text-center text-sm text-neutral-400">No searches yet.</p>;
  return (
    <div className="space-y-2">
      <Err msg={err} />
      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr className="label"><th className="px-4 py-2">Search</th><th className="px-4 py-2">By</th><th className="px-4 py-2">Status</th>
              <th className="px-4 py-2 text-right">Rows</th><th className="px-4 py-2">Date</th><th className="px-4 py-2" /></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {jobs.map((j) => (
              <tr key={j.id} className="align-top">
                <td className="max-w-xs px-4 py-3">
                  <div className="font-medium">{j.params?.query || `Search #${j.id}`}</div>
                  <div className="text-xs text-neutral-500">
                    {isActive(j) && (j.progress || "waiting in queue…")}
                    {j.status === "failed" && <span className="text-red-600">{j.error}</span>}
                  </div>
                </td>
                <td className="px-4 py-3 text-neutral-500">{j.username || "—"}</td>
                <td className="px-4 py-3"><Badge status={j.status} /></td>
                <td className="px-4 py-3 text-right tabular-nums">{j.status === "done" ? fmt(j.result?.rows) : "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-500">{when(j.created_at)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    {j.status === "done" && <>
                      <a className="btn-ghost inline-flex items-center" href={`#/searches/${j.id}`}>View</a>
                      <button className="btn-ghost" disabled={busy === j.id} onClick={() => download(j.id)}>{busy === j.id ? "…" : "CSV"}</button>
                    </>}
                    {j.status !== "running" && (
                      <button className="btn-ghost text-red-600" onClick={() => remove(j)}>{j.status === "queued" ? "Cancel" : "Delete"}</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SearchesPage() {
  const [status, setStatus] = useState("");
  const [mine, setMine] = useState(false);
  const { jobs, hasMore, err, loadMore, remove } = useJobs(qs({ status, mine: mine || "" }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-semibold">Searches</h1>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["queued", "running", "done", "failed", "cancelled"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Only mine
        </label>
        <a className="btn inline-flex items-center" href="#/search">New search</a>
      </div>
      <Err msg={err} />
      {jobs ? <JobsTable jobs={jobs} onRemoved={remove} /> : !err && <Loading />}
      {hasMore && <button className="btn-ghost w-full" onClick={loadMore}>Load more</button>}
    </div>
  );
}

export function SearchForm({ onStarted }) {
  const [countries, setCountries] = useState([]);
  const [country, setCountry] = useState("US");
  const [place, setPlace] = useState(null);           // {id, label} or null = whole country
  const [cats, setCats] = useState([]);               // [{id, label}]
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { getCountries().then(setCountries).catch((e) => setErr(e.message)); }, []);
  const c = countries.find((x) => x.code === country);
  const fetchPlaces = useCallback((q) => getJSON(`/options/places?${qs({ country, q })}`), [country]);
  const fetchCats = useCallback((q) => getJSON(`/options/categories?${qs({ q })}`)
    .then((list) => list.filter((o) => !cats.some((x) => x.id === o.id))), [cats]);

  const ready = cats.length > 0 && (place || c?.whole_country);

  async function submit(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const job = await getJSON("/search", { method: "POST", body: { country, place_id: place?.id || null, categories: cats.map((x) => x.id) } });
      setCats([]); onStarted(job);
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
                    placeholder={cats.length >= 10 ? "Maximum 10 business types" : "Type e.g. dental, salon, plumbing, IT"} />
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
      <Err msg={err} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-neutral-500">
          {ready ? `Will find: ${cats.map((x) => x.label).join(", ")} in ${place ? place.label : c?.name}` : "Pick a place and at least one business type"}
        </p>
        <button className="btn" disabled={!ready || busy}>{busy ? "Starting…" : "Get leads"}</button>
      </div>
    </form>
  );
}

export function NewSearchPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-lg font-semibold">New search</h1>
      <SearchForm onStarted={(job) => go(`/searches/${job.id}`)} />
      <p className="text-xs text-neutral-500">Searches run in the background, one at a time, and usually take 15-60 seconds.</p>
    </div>
  );
}

const PAGE = 50;

export function JobResultsPage({ id }) {
  const [job, setJob] = useState(null);
  const [data, setData] = useState(null);
  const [offset, setOffset] = useState(0);
  const [err, setErr] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => { setJob(null); setData(null); setOffset(0); getJSON(`/jobs/${id}`).then(setJob).catch((e) => setErr(e.message)); }, [id]);

  const running = job && isActive(job);
  useEffect(() => {                                   // follow progress until it finishes
    if (!running) return;
    const t = setInterval(() => getJSON(`/jobs/${id}`).then(setJob).catch(() => {}), 3000);
    return () => clearInterval(t);
  }, [id, running]);

  useEffect(() => {
    if (job?.status !== "done") return;
    let live = true;
    getJSON(`/jobs/${id}/leads?${qs({ offset, limit: PAGE })}`).then((d) => live && setData(d)).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [id, offset, job?.status]);

  async function download() {
    setDownloading(true);
    try { await downloadJob(id); } catch (e) { setErr(e.message); } finally { setDownloading(false); }
  }

  if (!job) return err ? <Err msg={err} /> : <Loading />;
  const r = job.result;
  return (
    <div className="space-y-4">
      <a href="#/searches" className="text-sm text-neutral-500 hover:text-neutral-900">← Searches</a>
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h1 className="text-lg font-semibold">{job.params?.query}</h1>
          <p className="text-sm text-neutral-500">
            by {job.username || "deleted user"} · {when(job.created_at)}
            {r && ` · ${fmt(r.rows)} businesses (${fmt(r.found)} found, ${fmt(r.merged)} merged) in ${r.seconds}s`}
          </p>
        </div>
        <Badge status={job.status} />
        {job.status === "done" && <button className="btn" disabled={downloading} onClick={download}>{downloading ? "Preparing…" : "Download CSV"}</button>}
      </div>
      <Err msg={err} />
      {running && <div className="card text-sm text-blue-700">{job.progress || "Waiting in queue…"} (this page updates automatically)</div>}
      {job.status === "failed" && <div className="card text-sm text-red-600">{job.error || "The search failed."}</div>}
      {job.status === "cancelled" && <div className="card text-sm text-neutral-500">This search was cancelled.</div>}
      {job.status === "done" && (data ? <>
        <LeadsTable items={data.items} />
        <div className="flex items-center justify-between text-sm">
          <span className="text-neutral-500">
            {data.total ? `${fmt(offset + 1)}–${fmt(Math.min(offset + PAGE, data.total))} of ${fmt(data.total)}` : "No rows"}
          </span>
          <div className="flex gap-2">
            <button className="btn-ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</button>
            <button className="btn-ghost" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>Next</button>
          </div>
        </div>
      </> : <Loading />)}
    </div>
  );
}

const ext = (url) => (url && !/^https?:\/\//i.test(url) ? `https://${url}` : url);

/* shared lead table; rows clickable when onRow is given */
export function LeadsTable({ items, onRow, showStage = false }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-neutral-400">No businesses match.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200">
      <table className="w-full text-sm">
        <thead className="bg-neutral-50 text-left">
          <tr className="label">
            <th className="px-3 py-2">Name</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Phone</th>
            <th className="px-3 py-2">Email</th><th className="px-3 py-2">Website</th><th className="px-3 py-2">City</th>
            {showStage && <th className="px-3 py-2">Stage</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {items.map((l, i) => (
            <tr key={l.id ?? i} className={onRow ? "cursor-pointer hover:bg-neutral-50" : ""} onClick={() => onRow?.(l)}>
              <td className="max-w-56 truncate px-3 py-2 font-medium" title={l.name}>{l.name}</td>
              <td className="whitespace-nowrap px-3 py-2 text-neutral-600">{catLabel(l.category)}</td>
              <td className="whitespace-nowrap px-3 py-2">{l.phone ? <a className="hover:underline" href={`tel:${l.phone}`} onClick={(e) => e.stopPropagation()}>{l.phone}</a> : "—"}</td>
              <td className="max-w-48 truncate px-3 py-2">{l.email ? <a className="hover:underline" href={`mailto:${l.email}`} onClick={(e) => e.stopPropagation()}>{l.email}</a> : "—"}</td>
              <td className="max-w-48 truncate px-3 py-2">{l.website ? <a className="text-blue-700 hover:underline" href={ext(l.website)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{l.website.replace(/^https?:\/\/(www\.)?/i, "")}</a> : "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 text-neutral-600">{[l.city, l.country].filter(Boolean).join(", ") || "—"}</td>
              {showStage && <td className="whitespace-nowrap px-3 py-2"><span className="rounded bg-neutral-100 px-2 py-0.5 text-xs">{l.stage || "—"}</span></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
