import { useState, type ReactNode } from 'react';
import type { Payment, RatingItem } from '../../api/records';
import { Button, Chip, Field, Modal } from '../../components/ui/Kit';
import { formatDateTime, formatNaira } from '../../utils/format';
import { textareaStyle } from '../messages/shared';

export const TAG_LABEL: Record<string, string> = {
  polite: 'Polite',
  on_time: 'On time',
  safe: 'Safe',
  clean: 'Clean',
  respectful: 'Respectful',
  friendly: 'Friendly',
};

export const shortId = (id: string) => id.slice(-8).toUpperCase();

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section style={{ marginTop: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Stars({ n }: { n: number }) {
  return (
    <span aria-label={`${n} out of 5 stars`} title={`${n} out of 5`} style={{ color: '#E8A400', letterSpacing: 1, whiteSpace: 'nowrap' }}>
      {'★'.repeat(n)}
      <span style={{ color: 'var(--color-border)' }}>{'★'.repeat(Math.max(0, 5 - n))}</span>
    </span>
  );
}

export function PaymentLine({ payment, moneyHidden }: { payment: Payment | null; moneyHidden: boolean }) {
  if (!payment) return <span style={{ color: 'var(--color-text-muted)' }}>No payment recorded</span>;
  const tone = payment.status === 'confirmed' ? 'green' : payment.status === 'cancelled' ? 'red' : 'amber';
  const label = payment.status === 'confirmed' ? 'Paid' : payment.status === 'cancelled' ? 'Cancelled' : 'Not paid yet';
  return (
    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <Chip tone={tone}>{label}</Chip>
      {!moneyHidden && payment.charged !== undefined && payment.charged !== null && (
        <span>
          {formatNaira(payment.charged)}
          {!!payment.discount && (
            <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>
              {' '}
              (fare {formatNaira(payment.fare ?? 0)}, discount {formatNaira(payment.discount)})
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export function RatingsList({ items }: { items: RatingItem[] }) {
  if (!items.length) return <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No rating yet.</div>;
  return (
    <div>
      {items.map((r, i) => (
        <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Stars n={r.stars} />
              {r.tags.map((t) => (
                <Chip key={t}>{TAG_LABEL[t] ?? t}</Chip>
              ))}
            </span>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
              {r.by} · {formatDateTime(r.created_at)}
            </span>
          </div>
          {r.comment && <div style={{ marginTop: 4 }}>“{r.comment}”</div>}
        </div>
      ))}
    </div>
  );
}

/** Asks for the reason before a change; the reason is kept in the activity log. */
export function ReasonModal({
  title,
  intro,
  hint,
  confirmLabel,
  tone = 'danger',
  onClose,
  onConfirm,
}: {
  title: string;
  intro: ReactNode;
  hint: string;
  confirmLabel: string;
  tone?: 'danger' | 'green' | 'dark';
  onClose: () => void;
  onConfirm: (reason: string) => Promise<unknown>;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = reason.trim().length >= 3;
  return (
    <Modal title={title} onClose={onClose} width={480}>
      <div style={{ fontSize: 14, marginBottom: 14, lineHeight: 1.5 }}>{intro}</div>
      <Field label="Reason" hint={hint}>
        <textarea autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} style={textareaStyle} maxLength={500} />
      </Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button
          tone={tone}
          disabled={!ok || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm(reason.trim());
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

/** "Download spreadsheet" button state: shows progress and reports failures. */
export function useDownload(run: () => Promise<void>, onError: (err: unknown) => void) {
  const [busy, setBusy] = useState(false);
  return {
    busy,
    start: async () => {
      setBusy(true);
      try {
        await run();
      } catch (err) {
        onError(err);
      } finally {
        setBusy(false);
      }
    },
  };
}
