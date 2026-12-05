import { useRef, type CSSProperties, type ReactNode } from 'react';
import { fillExample, smsParts, type Channel, type ChannelStats, type MessageStatus } from '../../api/messaging';
import { Chip, inputStyle } from '../../components/ui/Kit';

export const textareaStyle: CSSProperties = { ...inputStyle, height: 'auto', padding: '12px 14px', lineHeight: 1.5, resize: 'vertical' };

export const CHANNEL_LABEL: Record<Channel, string> = { email: 'Email', sms: 'SMS', push: 'Push' };

const STATUS: Record<MessageStatus, { label: string; tone: 'grey' | 'green' | 'dark' | 'red' | 'amber' | 'blue' }> = {
  pending_approval: { label: 'Waiting for approval', tone: 'amber' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  sending: { label: 'Sending', tone: 'green' },
  sent: { label: 'Sent', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
  rejected: { label: 'Rejected', tone: 'red' },
};

export function StatusChip({ status }: { status: MessageStatus }) {
  const s = STATUS[status];
  return <Chip tone={s.tone}>{s.label}</Chip>;
}

export function ChannelChips({ channels }: { channels: Channel[] }) {
  return (
    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
      {channels.map((c) => (
        <Chip key={c}>{CHANNEL_LABEL[c]}</Chip>
      ))}
    </span>
  );
}

export function StatsLine({ stats }: { stats: ChannelStats }) {
  const entries = Object.entries(stats) as [Channel, { sent: number; failed: number; skipped: number }][];
  if (!entries.length) return <span style={{ color: 'var(--color-text-muted)' }}>-</span>;
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13 }}>
      {entries.map(([c, s]) => (
        <span key={c} style={{ whiteSpace: 'nowrap' }}>
          <span style={{ color: 'var(--color-text-secondary)' }}>{CHANNEL_LABEL[c]}:</span> {s.sent.toLocaleString()} sent
          {s.failed > 0 && <span style={{ color: '#B42318' }}> · {s.failed.toLocaleString()} failed</span>}
        </span>
      ))}
    </span>
  );
}

/** A text box with buttons that drop fill-ins like {first_name} in at the cursor. */
export function TextBox({
  value,
  onChange,
  fillIns = [],
  rows = 3,
  placeholder,
  sms,
  single,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  fillIns?: string[];
  rows?: number;
  placeholder?: string;
  sms?: boolean;
  single?: boolean;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const insert = (key: string) => {
    const el = ref.current;
    const token = `{${key}}`;
    if (!el) return onChange(value + token);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };
  return (
    <div>
      {single ? (
        <input ref={ref} aria-label={ariaLabel} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={inputStyle} />
      ) : (
        <textarea ref={ref} aria-label={ariaLabel} value={value} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={textareaStyle} />
      )}
      {(fillIns.length > 0 || sms) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {fillIns.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => insert(k)}
                title={`Insert {${k}}`}
                style={{ border: '1px dashed var(--color-border)', background: 'transparent', borderRadius: 999, padding: '2px 9px', fontSize: 12, cursor: 'pointer', color: 'var(--color-text-secondary)', font: 'inherit' }}
              >
                + {k.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          {sms && (
            <span style={{ fontSize: 12, color: smsParts(value) > 1 ? '#8A5300' : 'var(--color-text-muted)' }}>
              {value.length} characters · {smsParts(value)} text{smsParts(value) > 1 ? 's' : ''} per person
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function PreviewLabel({ children }: { children: ReactNode }) {
  return <div style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '14px 0 6px', textTransform: 'uppercase', letterSpacing: 0.4 }}>{children}</div>;
}

export function PushPreview({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ background: '#F2F3F5', borderRadius: 16, padding: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <span style={{ width: 34, height: 34, borderRadius: 9, background: '#050505', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 15, flexShrink: 0 }}>S</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--color-text-muted)' }}>
          <span>Sabi Ride</span>
          <span>now</span>
        </div>
        <div style={{ fontWeight: 600, fontSize: 14, wordBreak: 'break-word' }}>{fillExample(title) || 'Title'}</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>{fillExample(body) || 'Message'}</div>
      </div>
    </div>
  );
}

export function SmsPreview({ body }: { body: string }) {
  return (
    <div style={{ background: '#F2F3F5', borderRadius: 16, padding: 12 }}>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 6 }}>From: SabiRide (your Sendchamp sender name)</div>
      <div style={{ background: '#fff', borderRadius: '14px 14px 14px 4px', padding: '9px 12px', fontSize: 14, maxWidth: '92%', whiteSpace: 'pre-wrap', wordBreak: 'break-word', border: '1px solid var(--color-border)' }}>
        {fillExample(body) || 'Message'}
      </div>
    </div>
  );
}

export function EmailPreview({ subject, body }: { subject: string; body: string }) {
  return (
    <div style={{ border: '1px solid var(--color-border)', borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border)', fontSize: 13 }}>
        <span style={{ color: 'var(--color-text-muted)' }}>Subject: </span>
        <strong>{fillExample(subject) || 'Subject'}</strong>
      </div>
      <div style={{ background: '#050505', color: 'var(--color-primary)', padding: '10px 14px', fontWeight: 700 }}>Sabi Ride</div>
      <div style={{ padding: 14, fontSize: 14, whiteSpace: 'pre-wrap', lineHeight: 1.5, maxHeight: 260, overflow: 'auto', wordBreak: 'break-word' }}>{fillExample(body) || 'Message'}</div>
    </div>
  );
}

export function Notice({ tone = 'amber', children }: { tone?: 'amber' | 'red' | 'grey'; children: ReactNode }) {
  const t = {
    amber: { background: '#FFF8EA', borderColor: '#F5DDA8', color: '#6B4300' },
    red: { background: '#FFF7F7', borderColor: '#F8C9C9', color: '#B42318' },
    grey: { background: 'var(--color-surface-2)', borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' },
  }[tone];
  return <div style={{ ...t, border: '1px solid', borderRadius: 14, padding: '11px 14px', fontSize: 14, marginBottom: 14 }}>{children}</div>;
}

export const toLocalInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
