import { useEffect, type CSSProperties, type ReactNode } from 'react';

/** Small shared pieces: popup, form field, buttons, labels, tabs. */

export function Modal({ title, onClose, children, width = 520 }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{ position: 'fixed', inset: 0, background: 'rgba(10,10,12,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16 }}
    >
      <div className="card" style={{ width: '100%', maxWidth: width, maxHeight: '90vh', overflow: 'auto', padding: 26, boxShadow: '0 24px 60px rgba(0,0,0,0.18)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 className="card-title" style={{ fontSize: 21 }}>{title}</h2>
          <button onClick={onClose} aria-label="Close" style={{ border: 'none', background: 'var(--color-surface-2)', width: 34, height: 34, borderRadius: '50%', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const inputStyle: CSSProperties = {
  width: '100%',
  height: 44,
  padding: '0 14px',
  borderRadius: 12,
  border: '1px solid var(--color-border)',
  background: 'var(--color-surface-2)',
  font: 'inherit',
  fontSize: 15,
  outline: 'none',
  color: 'var(--color-text-primary)',
};

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label style={{ display: 'block', marginBottom: 14 }}>
      <span style={{ display: 'block', fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 6 }}>{label}</span>
      {children}
      {hint && <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 5 }}>{hint}</span>}
    </label>
  );
}

export function Button({ children, onClick, tone = 'dark', disabled, title, small }: { children: ReactNode; onClick?: () => void; tone?: 'dark' | 'green' | 'light' | 'danger'; disabled?: boolean; title?: string; small?: boolean }) {
  const tones = {
    dark: { background: '#111', color: '#fff', border: '1px solid #111' },
    green: { background: 'var(--color-primary)', color: '#fff', border: '1px solid var(--color-primary)' },
    light: { background: 'var(--color-surface)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' },
    danger: { background: 'var(--color-surface)', color: '#B42318', border: '1px solid #F3C7C3' },
  }[tone];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        ...tones,
        height: small ? 34 : 42,
        padding: small ? '0 14px' : '0 20px',
        borderRadius: 999,
        font: 'inherit',
        fontSize: small ? 13 : 14,
        fontWeight: 500,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  );
}

export function Chip({ children, tone = 'grey' }: { children: ReactNode; tone?: 'grey' | 'green' | 'dark' | 'red' | 'amber' | 'blue' }) {
  const t = {
    grey: { background: 'var(--color-surface-2)', color: 'var(--color-text-secondary)' },
    green: { background: 'var(--color-primary-light)', color: 'var(--color-primary-dark)' },
    dark: { background: '#111', color: '#fff' },
    red: { background: '#FDE8E8', color: '#B42318' },
    amber: { background: '#FFF1D6', color: '#8A5300' },
    blue: { background: '#E6EDFF', color: '#1F4BD8' },
  }[tone];
  return <span style={{ ...t, display: 'inline-flex', alignItems: 'center', padding: '2px 9px', borderRadius: 999, fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap' }}>{children}</span>;
}

/** Pill-shaped tab switcher used at the top of pages. */
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4, padding: 4, borderRadius: 999, background: 'var(--color-surface)', border: '1px solid var(--color-border)', marginBottom: 16 }}>
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          style={{
            border: 'none',
            borderRadius: 999,
            padding: '9px 18px',
            font: 'inherit',
            fontSize: 14,
            cursor: 'pointer',
            background: value === t.key ? 'var(--color-primary)' : 'transparent',
            color: value === t.key ? '#fff' : 'var(--color-text-secondary)',
          }}
        >
          {t.label}
          {t.count !== undefined && <span style={{ marginLeft: 6, opacity: 0.75 }}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
