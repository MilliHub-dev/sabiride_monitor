import type { CSSProperties, ReactNode } from 'react';
import { inputStyle } from '../../components/ui/Kit';

/** An on/off switch with its label beside it. */
export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: disabled ? 'default' : 'pointer', marginBottom: 14, opacity: disabled ? 0.6 : 1 }}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        style={{
          width: 40,
          height: 24,
          borderRadius: 12,
          border: 'none',
          flexShrink: 0,
          padding: 2,
          background: checked ? 'var(--color-primary)' : 'var(--color-border-strong, #C9CED6)',
          cursor: disabled ? 'default' : 'pointer',
          transition: 'background .15s',
        }}
      >
        <span style={{ display: 'block', width: 20, height: 20, borderRadius: 10, background: '#fff', transform: checked ? 'translateX(16px)' : 'none', transition: 'transform .15s', boxShadow: '0 1px 2px rgba(0,0,0,.2)' }} />
      </button>
      <span style={{ fontSize: 14 }}>
        <span style={{ fontWeight: 500 }}>{label}</span>
        {hint && <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{hint}</span>}
      </span>
    </label>
  );
}

/** A number box that keeps what's typed as text, so half-typed values aren't lost. */
export function NumInput({ value, onChange, prefix, suffix, disabled, width, ariaLabel }: { value: string; onChange: (v: string) => void; prefix?: string; suffix?: string; disabled?: boolean; width?: number | string; ariaLabel?: string }) {
  return (
    <span style={{ position: 'relative', display: 'block', width: width ?? '100%' }}>
      {prefix && <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', fontSize: 14 }}>{prefix}</span>}
      <input
        inputMode="decimal"
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.,-]/g, ''))}
        style={{ ...inputStyle, paddingLeft: prefix ? 30 : 14, paddingRight: suffix ? 44 : 14, opacity: disabled ? 0.7 : 1 }}
      />
      {suffix && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', fontSize: 13 }}>{suffix}</span>}
    </span>
  );
}

export const toNum = (s: string) => {
  const n = Number(String(s).replace(/,/g, ''));
  return s.trim() === '' || !Number.isFinite(n) ? NaN : n;
};
export const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'danger'; children: ReactNode }) {
  const colours = { info: ['#EEF4FF', '#1D4ED8'], warn: ['#FFF7E6', '#8A5A00'], danger: ['#FEECEB', '#B42318'] }[tone];
  return <div style={{ background: colours[0], color: colours[1], borderRadius: 12, padding: '10px 14px', fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>{children}</div>;
}

export function ReadOnlyNote() {
  return <Notice>You can look but not change these. Changing them needs the “Manage pricing & promotions” permission.</Notice>;
}

export function Card({ title, note, children, right }: { title?: string; note?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="card" style={{ padding: '18px 22px', marginBottom: 16 }}>
      {(title || right) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: note ? 2 : 12 }}>
          {title && <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>{title}</h2>}
          {right}
        </div>
      )}
      {note && <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 14 }}>{note}</div>}
      {children}
    </section>
  );
}

export const grid = (min = 200): CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, columnGap: 14 });
