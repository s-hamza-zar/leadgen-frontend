import { useEffect, useState } from "react";
import { getJSON } from "../api.js";
import { Err, Loading, fmt } from "../ui.jsx";
import { JobsTable, useJobs } from "./searches.jsx";

export function HomePage() {
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState("");
  const { jobs, err: jobsErr, remove } = useJobs("", 8);

  useEffect(() => { getJSON("/stats").then(setStats).catch((e) => setErr(e.message)); }, []);

  const tiles = [
    ["Leads", stats?.leads, "#/leads"],
    ["Searches", stats?.searches, "#/searches"],
    ["Running now", stats?.searches_running, "#/searches"],
    ["Users", stats?.users, "#/users"],
  ];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-semibold">Home</h1>
        <a className="btn inline-flex items-center" href="#/search">New search</a>
      </div>
      <Err msg={err} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, n, href]) => (
          <a key={label} href={href} className="card block hover:border-neutral-400">
            <div className="label">{label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{stats ? fmt(n) : "…"}</div>
          </a>
        ))}
      </div>
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="label">Recent searches</h2>
          <a className="text-sm text-neutral-500 hover:text-neutral-900" href="#/searches">All searches →</a>
        </div>
        <Err msg={jobsErr} />
        {jobs ? <JobsTable jobs={jobs} onRemoved={remove} /> : !jobsErr && <Loading />}
      </section>
    </div>
  );
}
