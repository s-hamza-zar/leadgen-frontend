import { useEffect, useRef, useState } from "react";

export const fmt = (n) => (n ?? 0).toLocaleString();
export const catLabel = (id) => (id || "").replaceAll("_", " ");
export const when = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
export const go = (path) => { window.location.hash = path; };

export const Err = ({ msg }) => (msg ? <p className="text-sm text-red-600">{msg}</p> : null);
export const Loading = ({ text = "Loading…" }) => <p className="py-6 text-center text-sm text-neutral-400">{text}</p>;

const BADGE = {
  queued: "bg-neutral-100 text-neutral-600", running: "bg-blue-50 text-blue-700",
  done: "bg-green-50 text-green-700", failed: "bg-red-50 text-red-700", cancelled: "bg-neutral-100 text-neutral-400",
};
export const Badge = ({ status }) => (
  <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs ${BADGE[status] || BADGE.queued}`}>{status}</span>
);

/* type-ahead: fetches options as you type, click to pick */
export function Combobox({ placeholder, fetchOptions, onPick, disabled, className = "", chevron = false }) {
  const [text, setText] = useState("");
  const [opts, setOpts] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef();

  useEffect(() => {
    if (!open) return;
    let live = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchOptions(text).then((o) => live && setOpts(o)).catch(() => live && setOpts([])), 200);
    return () => { live = false; clearTimeout(timer.current); };
  }, [text, open, fetchOptions]);

  return (
    <div className={`relative ${className}`}>
      <input className={`input w-full ${chevron ? "pr-8 placeholder:text-neutral-900" : ""}`} placeholder={placeholder} value={text} disabled={disabled}
             onChange={(e) => { setText(e.target.value); setOpen(true); }}
             onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {chevron && (
        <svg className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
        </svg>
      )}
      {open && opts.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-neutral-200 bg-white py-1 text-sm shadow-sm">
          {opts.map((o) => (
            <li key={o.id}>
              <button type="button" className="flex w-full justify-between px-3 py-1.5 text-left hover:bg-neutral-100"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { onPick(o); setText(""); setOpen(false); }}>
                <span>{o.label}</span>
                {o.type === "region" && <span className="text-xs text-neutral-400">whole state</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* side drawer (or centered dialog with `center`) that closes on Escape / backdrop click */
export function Drawer({ title, onClose, children, center = false }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className={`fixed inset-0 z-40 flex bg-black/30 ${center ? "items-center justify-center p-4" : "justify-end"}`}
         onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`flex w-full max-w-md flex-col bg-white shadow-xl ${center ? "max-h-full rounded-lg" : "h-full"}`}>
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button className="text-xl leading-none text-neutral-400 hover:text-neutral-900" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="flex-1 overflow-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export const Field = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="label">{label}</span>
    {children}
  </label>
);
