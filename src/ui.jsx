import { useEffect, useId, useRef, useState } from "react";

export const fmt = (n) => (n ?? 0).toLocaleString();
export const catLabel = (id) => (id || "").replaceAll("_", " ");
export const when = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
export const go = (path) => { window.location.hash = path; };

/* ---------------------------------------------------------------- brand + icons */
export const Logo = ({ className = "h-8 w-8" }) => (
  <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" className="fill-brand-600" />
    <circle cx="16" cy="16" r="8.5" fill="none" stroke="#fff" strokeWidth="2.5" />
    <circle cx="16" cy="16" r="3" fill="#fff" />
    <path d="M16 4v5M16 23v5M4 16h5M23 16h5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
  </svg>
);

export const Brand = ({ light = false }) => (
  <span className="flex items-center gap-2.5">
    <Logo />
    <span className={`text-lg font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>
      Lead<span className={light ? "text-brand-200" : "text-brand-600"}>Gen</span>
    </span>
  </span>
);

const PATHS = {
  home: "m2.25 12 8.954-8.955a1.126 1.126 0 0 1 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25",
  plus: "M12 9v6m3-3H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  search: "m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z",
  clock: "M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  list: "M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z",
  users: "M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z",
  logout: "M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9",
  lock: "M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z",
  menu: "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5",
  chevron: "m19.5 8.25-7.5 7.5-7.5-7.5",
  check: "m4.5 12.75 6 6 9-13.5",
  x: "M6 18 18 6M6 6l12 12",
  download: "M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3",
  bolt: "m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z",
  trash: "m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0",
  arrowLeft: "M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18",
  question: "M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z",
  phone: "M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 0 1-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z",
  mail: "M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0 0c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3 7.5 7.03 7.5 12s2.015 9 4.5 9ZM3.6 9h16.8M3.6 15h16.8",
  filter: "M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 0 1-.659 1.591l-5.432 5.432a2.25 2.25 0 0 0-.659 1.591v2.927a2.25 2.25 0 0 1-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 0 0-.659-1.591L3.659 7.409A2.25 2.25 0 0 1 3 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0 1 12 3Z",
  copy: "M16.5 8.25V6a2.25 2.25 0 0 0-2.25-2.25H6A2.25 2.25 0 0 0 3.75 6v8.25A2.25 2.25 0 0 0 6 16.5h2.25m8.25-8.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-7.5A2.25 2.25 0 0 1 8.25 18v-1.5m8.25-8.25h-6a2.25 2.25 0 0 0-2.25 2.25v6",
};
export const Icon = ({ name, className = "h-5 w-5" }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={PATHS[name]} />
  </svg>
);

/* ---------------------------------------------------------------- small pieces */
export const Err = ({ msg }) =>
  msg ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</p> : null;

export const Loading = ({ text = "Loading…" }) => (
  <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-brand-500" />{text}
  </div>
);

export const Empty = ({ icon = "search", title, children }) => (
  <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <span className="rounded-full bg-brand-50 p-3 text-brand-600"><Icon name={icon} /></span>
    <p className="font-medium">{title}</p>
    {children && <div className="text-sm text-slate-500">{children}</div>}
  </div>
);

export const NoAccess = () => (
  <Empty icon="lock" title="You don't have access to this page">
    Only an admin can manage users. <a className="font-medium text-brand-600 hover:underline" href="#/">Go to Home</a>
  </Empty>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="flex flex-wrap items-end gap-3">
    <div className="mr-auto">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {children}
  </div>
);

const BADGE = {
  queued: ["bg-slate-100 text-slate-600", "bg-slate-400"],
  running: ["bg-brand-50 text-brand-700", "bg-brand-500 animate-pulse"],
  done: ["bg-emerald-50 text-emerald-700", "bg-emerald-500"],
  failed: ["bg-red-50 text-red-700", "bg-red-500"],
  cancelled: ["bg-slate-100 text-slate-400", "bg-slate-300"],
};
export const Badge = ({ status }) => {
  const [box, dot] = BADGE[status] || BADGE.queued;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${box}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{status}
    </span>
  );
};

/* close a popover when clicking outside `ref` */
function useOutside(ref, open, close) {
  useEffect(() => {
    if (!open) return;
    const f = (e) => !ref.current?.contains(e.target) && close();
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, [open, close, ref]);
}

const LIST = "absolute z-30 mt-1.5 max-h-72 w-full min-w-48 overflow-auto rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg";
const ITEM = "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left";

/* Custom dropdown. options: [{value, label}]. `prefix` shows "Prefix: label" on the button (filter style). */
export function Select({ value, onChange, options, prefix, placeholder = "Select…", className = "", buttonClassName = "" }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef();
  const listRef = useRef();
  const id = useId();
  const close = () => setOpen(false);
  useOutside(ref, open, close);

  const cur = options.find((o) => o.value === value);
  const shown = cur ? cur.label : placeholder;
  const isSet = cur && value !== "";

  const openList = () => { setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const pick = (o) => { onChange(o.value); setOpen(false); };

  useEffect(() => { if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" }); }, [open, active]);

  function onKey(e) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openList(); }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); options[active] && pick(options[active]); }
    else if (e.key === "Escape" || e.key === "Tab") { e.key === "Escape" && e.stopPropagation(); close(); }
    else if (e.key.length === 1) {                    // jump to first option starting with the typed letter
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" className={`input flex w-full items-center gap-2 text-left ${isSet && prefix ? "border-brand-200 bg-brand-50/50" : ""} ${buttonClassName}`}
              aria-haspopup="listbox" aria-expanded={open} aria-controls={id}
              onClick={() => (open ? close() : openList())} onKeyDown={onKey}>
        <span className="min-w-0 flex-1 truncate">
          {prefix && <span className="text-slate-500">{prefix}: </span>}
          <span className={cur ? "" : "text-slate-400"}>{shown}</span>
        </span>
        <Icon name="chevron" className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul id={id} ref={listRef} role="listbox" className={LIST}>
          {options.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value}
                className={`${ITEM} cursor-pointer ${i === active ? "bg-slate-100" : ""} ${o.value === value ? "font-medium text-brand-700" : ""}`}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
              <span className="truncate">{o.label}</span>
              {o.value === value && <Icon name="check" className="h-4 w-4 shrink-0" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* type-ahead: fetches options as you type, click or Enter to pick */
export function Combobox({ placeholder, fetchOptions, onPick, disabled, className = "", chevron = false }) {
  const [text, setText] = useState("");
  const [opts, setOpts] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const timer = useRef();

  useEffect(() => {
    if (!open) return;
    let live = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchOptions(text).then((o) => { if (live) { setOpts(o); setActive(0); } })
      .catch(() => live && setOpts([])), 200);
    return () => { live = false; clearTimeout(timer.current); };
  }, [text, open, fetchOptions]);

  const pick = (o) => { onPick(o); setText(""); setOpen(false); };
  function onKey(e) {
    if (!open || !opts.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(opts.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(opts[active]); }
    else if (e.key === "Escape") { e.stopPropagation(); setOpen(false); }
  }

  return (
    <div className={`relative ${className}`}>
      <Icon name={chevron ? "chevron" : "search"}
            className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ${chevron ? "right-3" : "left-3"}`} />
      <input className={`input w-full ${chevron ? "pr-9 placeholder:text-ink" : "pl-9"}`} placeholder={placeholder} value={text} disabled={disabled}
             onChange={(e) => { setText(e.target.value); setOpen(true); }} onKeyDown={onKey}
             onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && opts.length > 0 && (
        <ul className={LIST}>
          {opts.map((o, i) => (
            <li key={o.id}>
              <button type="button" className={`${ITEM} ${i === active ? "bg-slate-100" : ""}`}
                      onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                <span className="truncate">{o.label}</span>
                {o.type === "region" && <span className="shrink-0 rounded bg-brand-50 px-1.5 py-0.5 text-[11px] text-brand-700">whole state</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* chip with remove button */
export const Chip = ({ children, onRemove }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1.5 pl-3 text-xs font-medium text-brand-700">
    {children}
    <button type="button" className="rounded-full p-0.5 hover:bg-brand-100" onClick={onRemove} aria-label="Remove">
      <Icon name="x" className="h-3.5 w-3.5" />
    </button>
  </span>
);

/* side drawer (or centered dialog with `center`) that closes on Escape / backdrop click */
export function Drawer({ title, onClose, children, center = false }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className={`fixed inset-0 z-40 flex bg-slate-900/40 backdrop-blur-[2px] ${center ? "items-center justify-center p-4" : "justify-end"}`}
         onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`flex w-full max-w-md flex-col bg-white shadow-2xl ${center ? "max-h-full rounded-xl" : "h-full"}`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <button className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-ink" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export const Field = ({ label, children }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-medium text-slate-700">{label}</span>
    {children}
  </label>
);

/* ---------------------------------------------------------------- confirm dialog
   `await ask({title, message, confirm: "Delete", danger: true})` resolves true/false.
   <ConfirmHost /> is mounted once in App. */
let showConfirm = null;
export const ask = (opts) => new Promise((resolve) => (showConfirm ? showConfirm({ ...opts, resolve }) : resolve(window.confirm(opts.message))));

export function ConfirmHost() {
  const [d, setD] = useState(null);
  const okRef = useRef();
  useEffect(() => { showConfirm = setD; return () => { showConfirm = null; }; }, []);
  useEffect(() => {
    if (!d) return;
    okRef.current?.focus();
    const k = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); done(false); } };
    window.addEventListener("keydown", k, true);      // capture: runs before (and blocks) a drawer's Escape
    return () => window.removeEventListener("keydown", k, true);
  }, [d]);
  if (!d) return null;
  function done(v) { d.resolve(v); setD(null); }
  const danger = d.danger !== false;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
         onMouseDown={(e) => e.target === e.currentTarget && done(false)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"
           className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl">
        <div className="flex gap-4">
          <span className={`h-fit shrink-0 rounded-full p-2.5 ${danger ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-600"}`}>
            <Icon name={d.icon || (danger ? "trash" : "check")} />
          </span>
          <div className="space-y-1.5">
            <h2 id="confirm-title" className="font-semibold">{d.title}</h2>
            {d.message && <p className="text-sm text-slate-500">{d.message}</p>}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-ghost h-10 px-4" onClick={() => done(false)}>{d.cancel || "Cancel"}</button>
          <button ref={okRef} className={`btn ${danger ? "bg-red-600 hover:bg-red-700 focus-visible:ring-red-200" : ""}`}
                  onClick={() => done(true)}>{d.confirm || "Confirm"}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- clipboard */
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {                                             // fallback for non-secure contexts / older browsers
    const t = document.createElement("textarea");
    t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

/* small icon button that copies `value`; shows a check for a moment. Hidden when there's nothing to copy. */
export function CopyButton({ value, label = "Copy", className = "" }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1500); return () => clearTimeout(t); }, [done]);
  if (!value) return null;
  return (
    <button type="button" title={done ? "Copied!" : label} aria-label={label}
            className={`rounded-md p-1.5 transition ${done ? "text-emerald-600" : "text-slate-400 hover:bg-slate-100 hover:text-ink"} ${className}`}
            onClick={async (e) => { e.preventDefault(); e.stopPropagation(); if (await copyText(String(value))) setDone(true); }}>
      <Icon name={done ? "check" : "copy"} className="h-4 w-4" />
    </button>
  );
}

/* wraps an input/select and puts a copy button inside its right edge */
export const WithCopy = ({ value, right = "right-1.5", children }) => (
  <div className="relative">
    {children}
    <CopyButton value={value} className={`absolute top-1/2 -translate-y-1/2 ${right}`} />
  </div>
);
