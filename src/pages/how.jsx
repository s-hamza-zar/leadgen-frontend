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

const TIMING = "Typical search: 15-60 seconds";

/* 2xl = horizontal row; below that the flow runs top to bottom */
const ROW = "2xl:row-start-2";

function StepCard({ n, step }) {
  return (
    <li className={`flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs ${ROW}`}>
      <div className="flex items-start gap-3 2xl:flex-col">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white" aria-hidden="true">{n}</span>
        <h3 className="pt-1 font-semibold leading-snug 2xl:pt-0">
          <span className="sr-only">Step {n}: </span>{step.title}
        </h3>
      </div>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-700">{step.text}</p>
      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Under the hood</div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">{step.hood}</p>
      </div>
    </li>
  );
}

/* arrow pointing down; turned to point right on wide screens */
const Arrow = () => (
  <li aria-hidden="true" className={`flex items-center justify-center py-1 text-slate-400 2xl:px-0.5 2xl:py-0 ${ROW}`}>
    <svg className="h-7 w-7 2xl:-rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v17m0 0-6-6m6 6 6-6" />
    </svg>
  </li>
);

const TimingLabel = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700">
    <Icon name="clock" className="h-4 w-4 text-slate-500" />{TIMING}
  </span>
);

function Diagram() {
  const card = (i) => <StepCard key={`s${i}`} n={i + 1} step={STEPS[i]} />;
  return (
    <figure>
      <figcaption className="sr-only">
        LeadGen works in six steps: you choose what to find, a search job is queued, businesses are read from open map data,
        only usable leads are kept, duplicates are merged, and you get your results. {TIMING}, covering steps 3 to 5.
      </figcaption>
      <ol className="grid grid-cols-1 2xl:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr] 2xl:gap-y-3">
        {/* wide screens: bracket above steps 3-5 */}
        <li aria-hidden="true" className="hidden 2xl:col-start-5 2xl:col-end-10 2xl:row-start-1 2xl:flex 2xl:flex-col 2xl:items-center">
          <TimingLabel />
          <span className="mt-2 h-3 w-full rounded-t-lg border-x-2 border-t-2 border-dashed border-slate-300" />
        </li>
        {card(0)}<Arrow />{card(1)}<Arrow />
        {/* steps 3-5: bracketed group on small screens, flattened into the row on wide screens */}
        <li className="2xl:contents">
          <div className="relative border-l-2 border-dashed border-slate-300 pl-4 2xl:contents">
            <div className="mb-3 2xl:hidden"><TimingLabel /></div>
            <ol className="grid grid-cols-1 2xl:contents">
              {card(2)}<Arrow />{card(3)}<Arrow />{card(4)}
            </ol>
          </div>
        </li>
        <Arrow />{card(5)}
      </ol>
    </figure>
  );
}

export function HowItWorksPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        title="How LeadGen finds businesses"
        subtitle="You pick a place and a business type; LeadGen pulls matching businesses from a free open map dataset, removes duplicates, saves them, and gives you a CSV."
      />

      <section aria-labelledby="flow-h" className="mx-auto max-w-2xl 2xl:max-w-none">
        <h2 id="flow-h" className="sr-only">The six steps</h2>
        <Diagram />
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
