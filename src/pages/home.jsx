import { useCallback, useEffect, useState } from "react";
import { getJSON } from "../api.js";
import { Err, Icon, Loading, PageHeader, fmt } from "../ui.jsx";
import { JobsTable, UsageLine, useJobs, useUsage } from "./searches.jsx";

export function HomePage({ me }) {
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState("");
  const usage = useUsage();
  const { jobs, err: jobsErr, remove } = useJobs("", 8);

  const loadStats = useCallback(() => getJSON("/stats").then((d) => { setStats(d); setErr(""); }).catch((e) => setErr(e.message)), []);

  // reload when a search finishes; the API caches /stats for 60 s, so check again once that has expired
  const doneIds = jobs?.filter((j) => j.status === "done").map((j) => j.id).join() ?? "";
  useEffect(() => {
    loadStats();
    const t = setTimeout(loadStats, 65000);
    return () => clearTimeout(t);
  }, [doneIds, loadStats]);

  // and every minute while the page is open, plus when you come back to the tab
  useEffect(() => {
    const t = setInterval(loadStats, 60000);
    const onFocus = () => document.visibilityState === "visible" && loadStats();
    document.addEventListener("visibilitychange", onFocus);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onFocus); };
  }, [loadStats]);

  const tiles = [
    ["Leads", stats?.leads, "#/leads", "list"],
    ["Searches", stats?.searches, "#/searches", "clock"],
    ["Running now", stats?.searches_running, "#/searches", "bolt"],
    ["Users", stats?.users, "#/users", "users"],
  ];
  return (
    <div className="space-y-8">
      <PageHeader title={me ? `Welcome back, ${me.username}` : "Welcome back"} subtitle="Here's what's happening with your lead generation.">
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <a className="btn" href="#/searches"><Icon name="plus" className="h-4 w-4" />New search</a>
          <UsageLine usage={usage} />
        </div>
      </PageHeader>
      <Err msg={err} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map(([label, n, href, icon]) => (
          <a key={label} href={href} className="card group flex items-start justify-between gap-2 p-4 transition hover:border-brand-200 hover:shadow-md sm:p-5">
            <div className="min-w-0">
              <div className="text-sm text-slate-500">{label}</div>
              <div className="mt-1.5 truncate text-2xl font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-3xl">
                {stats ? fmt(n) : <span className="inline-block h-8 w-16 animate-pulse rounded bg-slate-100" />}
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-brand-50 p-1.5 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white sm:p-2">
              <Icon name={icon} className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </a>
        ))}
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent searches</h2>
          <a className="text-sm font-medium text-brand-600 hover:underline" href="#/searches">View all →</a>
        </div>
        <Err msg={jobsErr} />
        {jobs ? <JobsTable jobs={jobs} onRemoved={remove} /> : !jobsErr && <Loading />}
      </section>
    </div>
  );
}
