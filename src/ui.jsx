import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// ---------- data loading ----------
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then(
      (data) => live && setState({ data, loading: false, error: null }),
      (error) => live && setState((s) => ({ data: s.data, loading: false, error })),
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
export const notifyChanged = () => window.dispatchEvent(new Event('copc:changed'));

// ---------- toasts ----------
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((tone, text) => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, tone, text }]);
    setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), tone === 'error' ? 8000 : 4500);
  }, []);
  const api = useMemo(() => ({ success: (t) => push('success', t), error: (t) => push('error', t) }), [push]);
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`toast ${i.tone}`}>
            {i.text}
            <button className="icon-btn" aria-label="Dismiss" onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}>×</button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- small pieces ----------
const TONES = {
  Satisfied: 'green', 'Evidence accepted': 'green', Assessed: 'green', Active: 'green', Open: 'green',
  'Partially satisfied': 'yellow', 'Under review': 'yellow', 'Duplicate?': 'yellow', 'Possible duplicate': 'yellow', Resubmitted: 'yellow',
  'Not satisfied': 'red', 'Evidence returned': 'red', Returned: 'red', Overdue: 'red',
  Submitted: 'blue', New: 'blue',
  'Not reviewed': 'grey', 'Not assessed': 'grey', 'Not submitted': 'grey', Superseded: 'grey', Inactive: 'grey', Closed: 'grey',
};
export const Chip = ({ children, tone }) => <span className={`chip ${tone || TONES[children] || 'grey'}`}>{children}</span>;

export const Stat = ({ label, value, note, tone }) => (
  <div className="stat">
    <span className="stat-label">{label}</span>
    <strong className={`stat-value ${tone || ''}`}>{value}</strong>
    {note && <span className="stat-note">{note}</span>}
  </div>
);

const SEG = { Assessed: 'green', 'Under review': 'blue', Returned: 'red' };
export function Stack({ counts, total }) {
  const t = total ?? Object.values(counts).reduce((a, b) => a + b, 0);
  const label = Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ');
  return (
    <div className="stack" role="img" aria-label={`${label} of ${t}`}>
      {Object.entries(SEG).map(([k, tone]) => (counts[k] ? <span key={k} className={`seg ${tone}`} style={{ width: `${(counts[k] * 100) / (t || 1)}%` }} /> : null))}
    </div>
  );
}
export const Legend = () => (
  <ul className="legend">
    <li><i className="dot green" />Assessed</li>
    <li><i className="dot blue" />Under review</li>
    <li><i className="dot red" />Returned</li>
    <li><i className="dot grey" />Not submitted</li>
  </ul>
);

export const Spinner = ({ label = 'Loading…' }) => <div className="spinner" role="status"><span />{label}</div>;
export function ErrorBox({ error, onRetry }) {
  return (
    <div className="notice error" role="alert">
      <span>{error?.message || 'Something went wrong. Try again.'}</span>
      {onRetry && <button className="btn small" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export const Empty = ({ title, children }) => (
  <div className="empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>
);
export const Notice = ({ tone = 'info', children }) => <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : undefined}>{children}</div>;

export const Page = ({ title, subtitle, actions, children }) => (
  <>
    <header className="page-head">
      <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
    {children}
  </>
);
export const Card = ({ title, actions, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || actions) && <header className="card-head"><h2>{title}</h2>{actions}</header>}
    {children}
  </section>
);
export function Field({ label, error, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </label>
  );
}
export const Avatar = ({ name }) => <span className="avatar" aria-hidden="true">{(name || '?').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}</span>;

export function Segmented({ value, onChange, options, disabled, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''} disabled={disabled} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close">×</button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

const ICONS = {
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  check: 'M4 12l5 5L20 6',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  assign: 'M8 3h8v4H8zM6 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1M9 14l2 2 4-4',
  logout: 'M15 17l5-5-5-5M20 12H9M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4',
  menu: 'M4 6h16M4 12h16M4 18h16',
};
export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);
