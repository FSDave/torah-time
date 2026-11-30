import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

export function Loader({ label = 'Loading…' }) {
  return (
    <div className="loader" role="status">
      <div className="dots" aria-hidden="true"><span /><span /><span /></div>
      <p className="muted">{label}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="card state-card">
      <p className="state-icon" aria-hidden="true">⚠️</p>
      <p>{error?.message || 'Something went wrong.'}</p>
      {onRetry && <button className="btn btn-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ icon = '📭', title, children, action }) {
  return (
    <div className="card state-card">
      <p className="state-icon" aria-hidden="true">{icon}</p>
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function StatCard({ label, value, hint, icon }) {
  return (
    <div className="card stat-card">
      <div className="stat-label">{icon && <span aria-hidden="true">{icon}</span>} {label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint muted">{hint}</div>}
    </div>
  );
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="field-error">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = e => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector('input, textarea, button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Pagination({ total, limit, offset, onChange }) {
  if (total <= limit) return null;
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.ceil(total / limit);
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(offset - limit)}>← Prev</button>
      <span className="muted">Page {page} of {pages}</span>
      <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onChange(offset + limit)}>Next →</button>
    </nav>
  );
}

export function TagInput({ value, onChange, suggestions = [] }) {
  const add = raw => {
    const tag = raw.trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 30);
    if (tag && !value.includes(tag) && value.length < 10) onChange([...value, tag]);
  };
  return (
    <div className="tag-input">
      {value.map(t => (
        <span key={t} className="chip">
          #{t}
          <button type="button" onClick={() => onChange(value.filter(x => x !== t))} aria-label={`Remove ${t}`}>×</button>
        </span>
      ))}
      <input
        list="tag-suggestions"
        placeholder={value.length ? '' : 'Add tags…'}
        onKeyDown={e => {
          if ((e.key === 'Enter' || e.key === ',') && e.currentTarget.value) {
            e.preventDefault();
            add(e.currentTarget.value);
            e.currentTarget.value = '';
          } else if (e.key === 'Backspace' && !e.currentTarget.value && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={e => { if (e.currentTarget.value) { add(e.currentTarget.value); e.currentTarget.value = ''; } }}
      />
      <datalist id="tag-suggestions">
        {suggestions.filter(s => !value.includes(s)).map(s => <option key={s} value={s} />)}
      </datalist>
    </div>
  );
}

export function GuestBanner({ children = 'Sign up to save your progress, track streaks and bookmark passages.' }) {
  return (
    <div className="guest-banner">
      <span>{children}</span>
      <span className="guest-actions">
        <Link className="btn btn-gold btn-sm" to="/register">Create free account</Link>
        <Link className="btn btn-ghost btn-sm" to="/login">Log in</Link>
      </span>
    </div>
  );
}
