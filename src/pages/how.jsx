import { useId, useState } from "react";
import { Icon, PageHeader } from "../ui.jsx";

/* Static explainer for non-technical users. No API calls. */

const STEPS = [
  {
    title: "You choose what to find",
    text: "Pick a country, a city or state, and one or more business types (e.g. United States / Austin, TX / dental clinic). The lists only offer valid places and categories, so there are no spelling mistakes.",
    hood: "12 countries (US, UK, Canada, Australia, Saudi Arabia, UAE, Qatar, Kuwait, Bahrain, Oman, Jordan, Egypt), about 1,900 cities and regions, about 2,000 business categories.",
  },
  {
    title: "A search job is queued",
    text: "Your search becomes a job. Jobs run one at a time in the background, so you can keep working and watch its progress on the Searches page.",
    hood: "API server on Render; job status goes queued → running → done (or failed).",
  },
  {
    title: "Businesses are read from open map data",
    text: "LeadGen reads the free, public Overture Maps dataset (published by the Overture Maps Foundation, backed by Amazon, Meta, Microsoft and TomTom, and updated monthly). It only reads the part inside your chosen area that matches your business types. No website is scraped and no paid API is used.",
    hood: "DuckDB queries Overture's public files directly; only the selected area and categories are read.",
  },
  {
    title: "Only usable leads are kept",
    text: "Kept: businesses that are open and have at least a phone number or an email. Sub-types are included automatically (e.g. dental clinic also brings orthodontists and cosmetic dentists). Results are limited to the chosen country.",
    hood: "Filters on operating status, contact details, category hierarchy, country code.",
  },
  {
    title: "Duplicates are merged",
    text: "Each business is checked against everything already saved: same listing, same phone number, or same email. A match updates or completes the existing record instead of creating a duplicate, so the database gets better every time someone searches.",
    hood: "Match order = Overture ID → phone number → email; Turso (online SQLite) database.",
  },
  {
    title: "You get your results",
    text: "When the job finishes, view the businesses as a table or download a CSV (opens correctly in Excel, including Arabic). Every result is also added to the shared Leads list, where the team can filter, edit, track status (new, contacted, won...) and delete.",
    hood: "CSV columns are name, category, phone, email, website, social, address, city, region, country, lat, lon.",
  },
];

const GOOD_TO_KNOW = [
  ["Data freshness", "the source is updated monthly; some phone numbers or emails may be outdated."],
  ["Coverage", "strongest in the US, UK, Canada and Australia; thinner in some Middle East cities, and emails are less common there."],
  ["Whole-country searches", "are possible except for the US (pick a state or city)."],
  ["Slow first action", "the server sleeps after 15 minutes without use; the first action after that can take up to a minute."],
  ["Deleting a search", "removes it from history only; the businesses it found stay in Leads."],
];

const FAQ = [
  ["Is this scraping Google Maps?", "No. It uses an open dataset that is free to use; no Google data."],
  ["Why does a search return fewer results than Google Maps?", "Open data covers fewer small businesses, and only businesses with a phone or email are kept."],
  ["Why did my search say 'merged'?", "The same business was already saved (same phone/email), so it was completed instead of duplicated."],
  ["Can I add a business myself?", "Yes, from the Leads page (\"Add lead\")."],
];

/* ---------------------------------------------------------------- diagram
   One node/edge model, two layouts: a wide left-to-right canvas (xl+) and a tall top-to-bottom one (phones,
   tablets, small laptops). Coordinates are SVG units; on phones the tall layout renders at about 1:1.
   `step` = which explanation a box opens. `ext` = data source / output (dashed, no number). */
const NODES = [
  { id: "1", step: 1, title: "You choose", sub: ["Country, city or state,", "and business types"], wide: [16, 210], tall: [12, 16] },
  { id: "2", step: 2, title: "Job is queued", sub: ["Runs in the background,", "one job at a time"], wide: [224, 210], tall: [12, 136] },
  { id: "3", step: 3, title: "Read map data", sub: ["Only your area and", "business types"], wide: [432, 210], tall: [12, 256] },
  { id: "4", step: 4, title: "Filter leads", sub: ["Open businesses with", "a phone or email"], wide: [640, 210], tall: [12, 376] },
  { id: "5", step: 5, title: "Merge duplicates", sub: ["Matched by listing,", "phone, then email"], wide: [848, 210], tall: [12, 496] },
  { id: "6", step: 6, title: "Get results", sub: ["Table, CSV download", "and the Leads list"], wide: [1056, 210], tall: [12, 616] },
  { id: "src", step: 3, ext: true, title: "Overture Maps", sub: ["Free open map data,", "updated monthly"], short: "open map data", wide: [432, 40], tall: [236, 266] },
  { id: "db", step: 5, ext: true, title: "Shared Leads list", tallTitle: "Leads list", sub: ["Whole team can filter,", "edit and track"], short: "shared, editable", wide: [848, 380], tall: [236, 506] },
  { id: "csv", step: 6, ext: true, title: "CSV file", sub: ["Opens in Excel,", "Arabic included"], short: "opens in Excel", wide: [1056, 380], tall: [236, 626] },
];
const EDGES = [
  ["1", "2"], ["2", "3"], ["3", "4"], ["4", "5"], ["5", "6"],                 // the main flow (animated)
  ["src", "3", "reads", { side: true }],
  ["5", "db", "checks & saves", { side: true, both: true }],
  ["6", "csv", "download", { side: true }],
];

const LAYOUT = {
  wide: { w: 1248, h: 480, size: () => [176, 80], group: [416, 194, 624, 112], timing: { x: 1032, y: 186, anchor: "end" } },
  tall: { w: 360, h: 712, size: (n) => (n.ext ? [112, 60] : [200, 80]), group: [4, 244, 216, 344], timing: { x: 240, y: 404, anchor: "start", lines: true } },
};

function box(n, mode) {
  const [x, y] = n[mode];
  const [w, h] = LAYOUT[mode].size(n);
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

/* smooth connector between the facing sides of two boxes */
function connector(a, b) {
  const dx = b.cx - a.cx, dy = b.cy - a.cy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const s = Math.sign(dx) || 1;
    const x1 = s > 0 ? a.x + a.w : a.x, x2 = s > 0 ? b.x : b.x + b.w;
    const c = Math.max(Math.abs(x2 - x1) / 2, 12);
    return { d: `M${x1} ${a.cy} C${x1 + s * c} ${a.cy} ${x2 - s * c} ${b.cy} ${x2} ${b.cy}`, mx: (x1 + x2) / 2, my: (a.cy + b.cy) / 2, vertical: false };
  }
  const s = Math.sign(dy) || 1;
  const y1 = s > 0 ? a.y + a.h : a.y, y2 = s > 0 ? b.y : b.y + b.h;
  const c = Math.max(Math.abs(y2 - y1) / 2, 12);
  return { d: `M${a.cx} ${y1} C${a.cx} ${y1 + s * c} ${b.cx} ${y2 - s * c} ${b.cx} ${y2}`, mx: (a.cx + b.cx) / 2, my: (y1 + y2) / 2, vertical: true };
}

function FlowSvg({ mode, selected, onPick, className }) {
  const L = LAYOUT[mode];
  const uid = useId().replace(/:/g, "");
  const byId = Object.fromEntries(NODES.map((n) => [n.id, box(n, mode)]));
  const tall = mode === "tall";
  const [gx, gy, gw, gh] = L.group;
  const T = L.timing;

  return (
    <svg viewBox={`0 0 ${L.w} ${L.h}`} className={className} role="group" aria-label="Diagram of how a search flows through LeadGen">
      <defs>
        <marker id={`a${uid}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" className="fill-slate-500" />
        </marker>
      </defs>

      {/* server frame around steps 3-5 */}
      <rect x={gx} y={gy} width={gw} height={gh} rx="16" className="fill-white/50 stroke-slate-300" strokeDasharray="5 5" />
      <text x={T.x} y={T.y} textAnchor={T.anchor} className="fill-slate-600 text-[12px] font-medium">
        {T.lines
          ? <><tspan x={T.x}>⏱ usually</tspan><tspan x={T.x} dy="16">15-60 seconds</tspan></>
          : "⏱ Usually 15-60 seconds"}
      </text>

      {EDGES.map(([from, to, label, o = {}]) => {
        const c = connector(byId[from], byId[to]);
        return (
          <g key={from + to}>
            <path d={c.d} fill="none" className={o.side ? "stroke-slate-400" : "stroke-slate-500"} strokeWidth="1.6"
                  markerEnd={`url(#a${uid})`} markerStart={o.both ? `url(#a${uid})` : undefined} />
            {!o.side && <path d={c.d} fill="none" className="flow stroke-ink" strokeWidth="1.6" strokeDasharray="4 14" strokeLinecap="round" />}
            {label && !tall && (
              <text x={c.mx + (c.vertical ? 8 : 0)} y={c.my + 4} textAnchor={c.vertical ? "start" : "middle"}
                    className="fill-slate-600 stroke-slate-50 text-[12px]" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">{label}</text>
            )}
          </g>
        );
      })}

      {NODES.map((n) => {
        const b = byId[n.id];
        const on = selected === n.step;
        const small = tall && n.ext;
        const title = (tall && n.tallTitle) || n.title;
        const tx = n.ext ? b.x + 12 : b.x + 38;
        const pick = () => onPick(n.step);
        return (
          <g key={n.id} tabIndex={0} role="button" aria-pressed={on}
             aria-label={`${n.ext ? "" : `Step ${n.step}: `}${title}. Show explanation.`}
             className="group cursor-pointer outline-none"
             onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="12"
                  className={`transition ${n.ext ? "fill-slate-50" : "fill-white"} ${on ? "stroke-ink" : "stroke-slate-300 group-hover:stroke-slate-500 group-focus-visible:stroke-ink"}`}
                  strokeWidth={on ? 2.2 : 1.3} strokeDasharray={n.ext ? "5 4" : undefined}
                  style={on ? { filter: "drop-shadow(0 4px 10px rgb(15 23 42 / .12))" } : undefined} />
            {!n.ext && <>
              <circle cx={b.x + 22} cy={b.y + 23} r="11" className={on ? "fill-ink" : "fill-slate-700"} />
              <text x={b.x + 22} y={b.y + 27.5} textAnchor="middle" className="fill-white text-[12px] font-semibold">{n.step}</text>
            </>}
            <text x={tx} y={b.y + (small ? 25 : 28)} className={`fill-ink font-semibold ${small ? "text-[12.5px]" : "text-[14px]"}`}>{title}</text>
            {small
              ? <text x={tx} y={b.y + 43} className="fill-slate-500 text-[11px]">{n.short}</text>
              : n.sub.map((line, i) => (
                  <text key={i} x={b.x + 14} y={b.y + 52 + i * 16} className="fill-slate-500 text-[12px]">{line}</text>
                ))}
          </g>
        );
      })}
    </svg>
  );
}

function Canvas({ selected, onPick }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-xs">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <span className="mr-auto font-medium text-ink">Search flow</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm border border-slate-400 bg-white" />Step</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm border border-dashed border-slate-400 bg-slate-50" />Data source / output</span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <svg className="h-3 w-6" viewBox="0 0 24 12" aria-hidden="true">
            <path d="M1 6h19" className="stroke-slate-500" strokeWidth="1.6" />
            <path d="M18 2l4 4-4 4" fill="none" className="stroke-slate-500" strokeWidth="1.6" />
          </svg>
          Flow
        </span>
      </div>
      <div className="bg-[radial-gradient(circle,#cbd5e1_1px,transparent_1.2px)] [background-size:18px_18px] p-3 sm:p-6">
        <FlowSvg mode="wide" selected={selected} onPick={onPick} className="hidden h-auto w-full xl:block" />
        <FlowSvg mode="tall" selected={selected} onPick={onPick} className="mx-auto block h-auto w-full max-w-[400px] xl:hidden" />
      </div>
      <p className="border-t border-slate-200 bg-white px-4 py-2 text-xs text-slate-500">Click or tap any box to read what happens in that step.</p>
    </div>
  );
}

function StepDetails({ selected, onPick }) {
  return (
    <ol className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {STEPS.map((s, i) => {
        const n = i + 1, on = selected === n;
        return (
          <li key={n} id={`how-step-${n}`} className="scroll-mt-24">
            <button type="button" onClick={() => onPick(n)} aria-pressed={on}
                    className={`flex h-full w-full flex-col rounded-xl border bg-white p-5 text-left shadow-xs transition ${on ? "border-ink ring-1 ring-ink" : "border-slate-200 hover:border-slate-300"}`}>
              <span className="flex items-center gap-3">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${on ? "bg-ink" : "bg-slate-700"}`}>{n}</span>
                <span className="font-semibold leading-snug">{s.title}</span>
              </span>
              <span className="mt-3 flex-1 text-sm leading-relaxed text-slate-700">{s.text}</span>
              <span className="mt-4 block border-t border-slate-100 pt-3">
                <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Under the hood</span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-500">{s.hood}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function HowItWorksPage() {
  const [selected, setSelected] = useState(null);
  const pickFromDiagram = (n) => {
    setSelected(n);
    document.getElementById(`how-step-${n}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="space-y-10">
      <PageHeader
        title="How LeadGen finds businesses"
        subtitle="You pick a place and a business type; LeadGen pulls matching businesses from a free open map dataset, removes duplicates, saves them, and gives you a CSV."
      />

      <section aria-labelledby="flow-h" className="space-y-4">
        <h2 id="flow-h" className="sr-only">The six steps</h2>
        <Canvas selected={selected} onPick={pickFromDiagram} />
        <StepDetails selected={selected} onPick={setSelected} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="gtk-h" className="card">
          <h2 id="gtk-h" className="text-lg font-semibold">Good to know</h2>
          <ul className="mt-4 space-y-3">
            {GOOD_TO_KNOW.map(([k, v]) => (
              <li key={k} className="flex gap-3 text-sm leading-relaxed text-slate-700">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                <span><span className="font-medium text-ink">{k}:</span> {v}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq-h" className="card">
          <h2 id="faq-h" className="text-lg font-semibold">Questions</h2>
          <div className="mt-2 divide-y divide-slate-100">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md py-2.5 text-sm font-medium hover:text-slate-600 [&::-webkit-details-marker]:hidden">
                  {q}
                  <Icon name="chevron" className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180" />
                </summary>
                <p className="pb-3 text-sm leading-relaxed text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
