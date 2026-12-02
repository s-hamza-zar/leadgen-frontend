import { useCallback, useEffect, useRef, useState } from "react";
import { downloadJob, getCountries, getJSON, getUsage, onUsage, qs, refreshUsage, request } from "../api.js";
import { Badge, Chip, Combobox, Empty, Err, Icon, Loading, PageHeader, Select, ask, catLabel, fmt, when } from "../ui.jsx";

const isActive = (j) => j.status === "queued" || j.status === "running";

/* Loads /jobs newest-first with "load more" paging; polls every 3 s while any loaded job is queued/running. */
/* Daily search allowance. Fetches /usage when the component mounts; refreshUsage() updates every user of it. */
export function useUsage() {
  const [u, setU] = useState(getUsage);
  useEffect(() => { const off = onUsage(setU); refreshUsage(); return off; }, []);
  return u;
}

/* When a search we were watching run ends as "failed", it doesn't count, so fetch the new allowance. */
function useRefundCheck(jobs) {
  const prev = useRef({});
  useEffect(() => {
    if (!jobs) return;
    const now = Object.fromEntries(jobs.map((j) => [j.id, j.status]));
    if (jobs.some((j) => j.status === "failed" && isActive({ status: prev.current[j.id] }))) refreshUsage();
    prev.current = now;
  }, [jobs]);
}

const resetTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/* "2 of 3 searches left today": gray, amber at 1, red at 0 */
export function UsageLine({ usage, className = "" }) {
  if (!usage) return null;
  const { remaining, limit } = usage;
  const color = remaining <= 0 ? "text-red-600" : remaining === 1 ? "text-amber-700" : "text-slate-500";
  return (
    <p className={`text-xs font-medium ${color} ${className}`}>
      {remaining <= 0 ? `Daily limit reached. Resets at ${resetTime(usage.resets_at)}` : `${remaining} of ${limit} searches left today`}
    </p>
  );
}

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

  useRefundCheck(jobs);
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
    const queued = j.status === "queued";
    const ok = await ask(queued
      ? { title: "Cancel this search?", message: `"${j.params?.query}" hasn't started yet. It will be removed from the queue.`, confirm: "Cancel search", cancel: "Keep it" }
      : { title: "Delete this search?", message: `"${j.params?.query}" will be removed from history and its CSV can't be downloaded again. The businesses it found stay in Leads.`, confirm: "Delete search" });
    if (!ok) return;
    setErr("");
    try {
      await request(`/jobs/${j.id}`, { method: "DELETE" });
      onRemoved(j.id);
      if (queued) refreshUsage();
    } catch (e) { setErr(e.message); }
  }

  if (!jobs.length) return (
    <Empty icon="search" title="No searches yet">
      <a className="font-medium text-brand-600 hover:underline" href="#/searches">Start your first search →</a>
    </Empty>
  );
  const title = (j) => j.status === "done"
    ? <a href={`#/searches/${j.id}`} className="font-medium hover:text-brand-700">{j.params?.query || `Search #${j.id}`}</a>
    : <div className="font-medium">{j.params?.query || `Search #${j.id}`}</div>;
  const note = (j) => <>
    {isActive(j) && <div className="mt-0.5 text-xs text-brand-700">{j.progress || "waiting in queue…"}</div>}
    {j.status === "failed" && <div className="mt-0.5 text-xs text-red-600">{j.error}</div>}
  </>;
  const actions = (j, wide = false) => <>
    {j.status === "done" && <>
      <a className={`btn-ghost ${wide ? "flex-1" : ""}`} href={`#/searches/${j.id}`}>View</a>
      <button className={`btn-ghost ${wide ? "flex-1" : ""}`} disabled={busy === j.id} onClick={() => download(j.id)} title="Download CSV">
        <Icon name="download" className="h-4 w-4" />{busy === j.id ? "…" : "CSV"}
      </button>
    </>}
    {j.status !== "running" && (
      <button className="btn-ghost px-2.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              onClick={() => remove(j)} title={j.status === "queued" ? "Cancel" : "Delete"} aria-label={j.status === "queued" ? "Cancel" : "Delete"}>
        <Icon name={j.status === "queued" ? "x" : "trash"} className="h-4 w-4" />
      </button>
    )}
  </>;

  return (
    <div className="space-y-2">
      <Err msg={err} />
      {/* phones: one card per search */}
      <ul className="space-y-3 md:hidden">
        {jobs.map((j) => (
          <li key={j.id} className="card space-y-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{title(j)}{note(j)}</div>
              <Badge status={j.status} />
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              {j.status === "done" && <span className="font-medium text-ink">{fmt(j.result?.rows)} businesses</span>}
              <span>by {j.username || "—"}</span>
              <span>{when(j.created_at)}</span>
            </div>
            {j.status !== "running" && <div className="flex gap-2">{actions(j, true)}</div>}
          </li>
        ))}
      </ul>
      {/* tablets and up: table */}
      <div className="table-wrap hidden md:block">
        <table className="w-full text-sm">
          <thead><tr><th>Search</th><th>By</th><th>Status</th><th className="text-right">Rows</th><th>Date</th><th /></tr></thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="hover:bg-slate-50/60">
                <td className="max-w-sm px-4 py-3">{title(j)}{note(j)}</td>
                <td className="px-4 py-3 text-slate-500">{j.username || "—"}</td>
                <td className="px-4 py-3"><Badge status={j.status} /></td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">{j.status === "done" ? fmt(j.result?.rows) : "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">{when(j.created_at)}</td>
                <td className="whitespace-nowrap px-4 py-3"><div className="flex justify-end gap-1.5">{actions(j)}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const STATUS_OPTS = [{ value: "", label: "Any" }, ...["queued", "running", "done", "failed", "cancelled"].map((s) => ({ value: s, label: s }))];
const WHO_OPTS = [{ value: "", label: "Everyone" }, { value: "true", label: "Only mine" }];

export function SearchesPage() {
  const [status, setStatus] = useState("");
  const [mine, setMine] = useState("");
  const { jobs, hasMore, err, loadMore, remove, refresh } = useJobs(qs({ status, mine }));
  return (
    <div className="space-y-8">
      <PageHeader title="Searches" subtitle="Find new businesses, then download or browse the results. Searches run one at a time and usually take 15-60 seconds." />
      <SearchForm onStarted={refresh} />
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-semibold">History</h2>
          <Select className="w-44" prefix="Status" value={status} onChange={setStatus} options={STATUS_OPTS} />
          <Select className="w-44" prefix="Run by" value={mine} onChange={setMine} options={WHO_OPTS} />
        </div>
        <Err msg={err} />
        {jobs ? <JobsTable jobs={jobs} onRemoved={remove} /> : !err && <Loading />}
        {hasMore && <button className="btn-ghost w-full" onClick={loadMore}>Load more</button>}
      </section>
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
  const [started, setStarted] = useState(null);       // job just started, for a short confirmation

  useEffect(() => { if (!started) return; const t = setTimeout(() => setStarted(null), 6000); return () => clearTimeout(t); }, [started]);
  useEffect(() => { getCountries().then(setCountries).catch((e) => setErr(e.message)); }, []);
  const c = countries.find((x) => x.code === country);
  const fetchPlaces = useCallback((q) => getJSON(`/options/places?${qs({ country, q })}`), [country]);
  const fetchCats = useCallback((q) => getJSON(`/options/categories?${qs({ q })}`)
    .then((list) => list.filter((o) => !cats.some((x) => x.id === o.id))), [cats]);

  const ready = cats.length > 0 && (place || c?.whole_country);

  const usage = useUsage();
  const limitReached = usage?.remaining <= 0;

  async function submit(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const job = await getJSON("/search", { method: "POST", body: { country, place_id: place?.id || null, categories: cats.map((x) => x.id) } });
      setCats([]); setStarted(job); onStarted(job);
      refreshUsage();
    } catch (e) {
      setErr(e.message);
      if (e.status === 429) refreshUsage();
    } finally { setBusy(false); }
  }

  const Step = ({ n, title, hint, children }) => (
    <div className="grid gap-3 border-b border-slate-100 py-5 first:pt-0 last:border-0 sm:grid-cols-[14rem_1fr]">
      <div className="flex gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">{n}</span>
        <div><div className="text-sm font-medium">{title}</div>{hint && <div className="text-xs text-slate-500">{hint}</div>}</div>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );

  return (
    <form onSubmit={submit} className="card p-6">
      {Step({ n: 1, title: "Country", children: (
        <Select value={country} onChange={(v) => { setCountry(v); setPlace(null); }}
                options={countries.map((x) => ({ value: x.code, label: x.name }))} placeholder="Loading countries…" />
      ) })}
      {Step({ n: 2, title: "City or state", hint: c?.whole_country ? "Optional for this country" : "Required", children: place ? (
        <div className="flex items-center gap-2">
          <Chip onRemove={() => setPlace(null)}>{place.label}{place.type === "region" && " (whole state)"}</Chip>
        </div>
      ) : (
        <Combobox key={country} fetchOptions={fetchPlaces} onPick={setPlace}
                  placeholder={c?.whole_country ? `Search a city or state, or leave empty for all of ${c.name}` : "Search a city or state, e.g. Austin"} />
      ) })}
      {Step({ n: 3, title: "Business types", hint: "Up to 10", children: <>
        <Combobox fetchOptions={fetchCats} onPick={(o) => setCats((s) => [...s, o])} disabled={cats.length >= 10}
                  placeholder={cats.length >= 10 ? "Maximum 10 business types" : "Search e.g. dentist, salon, plumber, IT"} />
        {cats.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {cats.map((x) => <Chip key={x.id} onRemove={() => setCats((s) => s.filter((y) => y.id !== x.id))}>{x.label}</Chip>)}
          </div>
        )}
      </> })}
      <Err msg={err} />
      {started && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <Icon name="check" className="h-4 w-4" />Search started: {started.params?.query}. Follow its progress in History below.
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3">
        <p className="text-sm text-slate-600">
          {ready ? <>Will find <b>{cats.map((x) => x.label).join(", ")}</b> in <b>{place ? place.label : c?.name}</b></> : "Pick a place and at least one business type"}
        </p>
        <div className="flex flex-col items-end gap-1.5">
          <UsageLine usage={usage} />
          <button className="btn" disabled={!ready || busy || limitReached}><Icon name="search" className="h-4 w-4" />{busy ? "Starting…" : "Get leads"}</button>
        </div>
      </div>
    </form>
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

  useRefundCheck(job ? [job] : null);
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
    <div className="space-y-6">
      <a href="#/searches" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-ink">
        <Icon name="arrowLeft" className="h-4 w-4" />Searches
      </a>
      <PageHeader title={job.params?.query || `Search #${job.id}`} subtitle={`by ${job.username || "deleted user"} · ${when(job.created_at)}`}>
        <Badge status={job.status} />
        {job.status === "done" && <button className="btn" disabled={downloading} onClick={download}>
          <Icon name="download" className="h-4 w-4" />{downloading ? "Preparing…" : "Download CSV"}
        </button>}
      </PageHeader>
      {r && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Businesses", fmt(r.rows)], ["New leads", fmt(r.inserted)], ["Updated leads", fmt(r.updated)], ["Took", `${r.seconds}s`]].map(([k, v]) => (
            <div key={k} className="card py-4"><div className="label">{k}</div><div className="mt-1 text-xl font-semibold tabular-nums">{v}</div></div>
          ))}
        </div>
      )}
      <Err msg={err} />
      {running && (
        <div className="card flex items-center gap-3 border-brand-200 bg-brand-50 text-sm text-brand-900">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          {job.progress || "Waiting in queue…"} <span className="text-brand-700/70">(updates automatically)</span>
        </div>
      )}
      {job.status === "failed" && <Err msg={job.error || "The search failed."} />}
      {job.status === "cancelled" && <Empty icon="x" title="This search was cancelled" />}
      {job.status === "done" && (data ? <>
        <LeadsTable items={data.items} />
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">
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
const STAGE_COLOR = {
  discovered: "bg-slate-100 text-slate-600", new: "bg-sky-50 text-sky-700", contacted: "bg-amber-50 text-amber-700",
  interested: "bg-violet-50 text-violet-700", won: "bg-emerald-50 text-emerald-700", lost: "bg-red-50 text-red-600",
};
export const StageTag = ({ stage }) => (
  <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STAGE_COLOR[stage] || "bg-slate-100 text-slate-600"}`}>{stage || "—"}</span>
);
const dash = <span className="text-slate-300">—</span>;

/* shared lead table; rows clickable when onRow is given */
export function LeadsTable({ items, onRow, showStage = false }) {
  if (!items.length) return <Empty icon="list" title="No businesses match">Try removing a filter.</Empty>;
  const stop = (e) => e.stopPropagation();
  const site = (w) => w.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  const pill = "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 active:bg-slate-100";
  return (<>
    {/* phones: one card per business, contact details as tap targets */}
    <ul className="space-y-3 md:hidden">
      {items.map((l, i) => (
        <li key={l.id ?? i} className={`card space-y-2.5 p-4 ${onRow ? "cursor-pointer active:bg-slate-50" : ""}`} onClick={() => onRow?.(l)}>
          <div className="flex items-start justify-between gap-3">
            <div dir="auto" className="min-w-0 text-start font-medium leading-snug">{l.name}</div>
            {showStage && <StageTag stage={l.stage} />}
          </div>
          <div dir="auto" className="text-start text-xs text-slate-500">
            <span className="capitalize">{catLabel(l.category)}</span>
            {l.category && (l.city || l.country) && " · "}{[l.city, l.country].filter(Boolean).join(", ")}
          </div>
          {(l.phone || l.email || l.website) && (
            <div className="flex flex-wrap gap-2">
              {l.phone && <a className={pill} href={`tel:${l.phone}`} onClick={stop}><Icon name="phone" className="h-3.5 w-3.5 shrink-0" /><span className="tabular-nums">{l.phone}</span></a>}
              {l.email && <a className={pill} href={`mailto:${l.email}`} onClick={stop}><Icon name="mail" className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{l.email}</span></a>}
              {l.website && <a className={`${pill} text-brand-700`} href={ext(l.website)} target="_blank" rel="noreferrer" onClick={stop}><Icon name="globe" className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{site(l.website)}</span></a>}
            </div>
          )}
        </li>
      ))}
    </ul>
    <div className="table-wrap hidden md:block [&_th]:px-3">
      <table className="w-full text-sm">
        <thead><tr><th>Name</th><th>Category</th><th>Phone</th><th>Email</th><th>Website</th><th>City</th>{showStage && <th>Stage</th>}</tr></thead>
        <tbody>
          {items.map((l, i) => (
            <tr key={l.id ?? i} className={onRow ? "cursor-pointer hover:bg-brand-50/40" : ""} onClick={() => onRow?.(l)}>
              <td dir="auto" className="max-w-64 truncate px-3 py-2.5 text-start font-medium" title={l.name}>{l.name}</td>
              <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 capitalize">{catLabel(l.category) || dash}</td>
              <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{l.phone ? <a className="hover:text-brand-700" href={`tel:${l.phone}`} onClick={stop}>{l.phone}</a> : dash}</td>
              <td className="max-w-52 truncate px-3 py-2.5" title={l.email || ""}>{l.email ? <a className="hover:text-brand-700" href={`mailto:${l.email}`} onClick={stop}>{l.email}</a> : dash}</td>
              <td className="max-w-44 truncate px-3 py-2.5" title={l.website || ""}>{l.website ? <a className="text-brand-600 hover:underline" href={ext(l.website)} target="_blank" rel="noreferrer" onClick={stop}>{l.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a> : dash}</td>
              <td dir="auto" className="max-w-40 truncate px-3 py-2.5 text-start text-slate-600">{[l.city, l.country].filter(Boolean).join(", ") || dash}</td>
              {showStage && <td className="whitespace-nowrap px-3 py-2.5"><StageTag stage={l.stage} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </>);
}
