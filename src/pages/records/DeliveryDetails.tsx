import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../../api/access';
import { DELIVERY_STATUS, getDelivery, setDeliveryStatus, type DeliveryDetail } from '../../api/records';
import { Button, Chip, Modal } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { dash, formatDateTime } from '../../utils/format';
import { Info } from '../people/shared';
import { PaymentLine, RatingsList, ReasonModal, Section, shortId } from './shared';

const PACKAGE: Record<string, string> = { PARCEL: 'Parcel', DOCUMENT: 'Document', FRAGILE: 'Fragile', OTHER: 'Other' };

export default function DeliveryDetails({ deliveryId, onClose, onChanged }: { deliveryId: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<DeliveryDetail | null>(null);
  const [marking, setMarking] = useState<'DELIVERED' | 'CANCELLED' | null>(null);

  const load = useCallback(() => {
    getDelivery(deliveryId).then(setD).catch((err) => toast.error(errorMessage(err)));
  }, [deliveryId]);
  useEffect(load, [load]);

  const status = d ? DELIVERY_STATUS[d.status] ?? { label: d.status, tone: 'grey' as const } : null;

  return (
    <Modal title={`Delivery ${shortId(deliveryId)}`} onClose={onClose} width={820}>
      {!d || !status ? (
        <div className="skeleton" style={{ height: 320, borderRadius: 14 }} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Chip tone={status.tone}>{status.label}</Chip>
              {d.money_hidden && <Chip>Amounts hidden for your role</Chip>}
            </span>
            {d.can_change && (
              <span style={{ display: 'flex', gap: 8 }}>
                <Button small tone="green" onClick={() => setMarking('DELIVERED')}>
                  Mark delivered
                </Button>
                <Button small tone="danger" onClick={() => setMarking('CANCELLED')}>
                  Mark cancelled
                </Button>
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0 28px', marginTop: 12 }}>
            <div>
              <Info label="Sender">{d.sender ? `${d.sender.full_name} · ${dash(d.sender.phone_number)}` : '-'}</Info>
              <Info label="Recipient">{`${d.recipient.name} · ${d.recipient.phone}`}</Info>
              {d.recipient.email && <Info label="Recipient email">{d.recipient.email}</Info>}
              <Info label="Confirmation code">{d.confirmation_code ? <code>{d.confirmation_code}</code> : '-'}</Info>
              <Info label="Payment">
                <PaymentLine payment={d.payment} moneyHidden={d.money_hidden} />
              </Info>
            </div>
            <div>
              <Info label="Driver">{d.driver ? `${d.driver.full_name} · ${dash(d.driver.phone_number)}` : 'No driver yet'}</Info>
              {d.driver?.car && <Info label="Vehicle">{`${d.driver.car}${d.driver.plate ? ` · ${d.driver.plate}` : ''}`}</Info>}
              <Info label="Pickup">{d.pickup || '-'}</Info>
              <Info label="Drop-off">{d.destination || '-'}</Info>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0 28px' }}>
            <div>
              <Info label="Requested">{formatDateTime(d.created_at)}</Info>
              <Info label="Picked up">{d.started_at ? formatDateTime(d.started_at) : '-'}</Info>
            </div>
            <div>
              <Info label="Finished">{d.ended_at ? formatDateTime(d.ended_at) : d.estimated_arrival ? `Expected ${formatDateTime(d.estimated_arrival)}` : '-'}</Info>
              <Info label="Time taken">{d.minutes !== null ? `${d.minutes} min` : '-'}</Info>
            </div>
          </div>

          <Section title={d.packages.length > 1 ? `Packages (${d.packages.length})` : 'Package'}>
            {d.packages.length === 0 && <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No package details.</div>}
            {d.packages.map((p, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '7px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 }}>
                <Chip tone="blue">{PACKAGE[p.type] ?? p.type}</Chip>
                <span style={{ flex: 1, minWidth: 160 }}>{p.description || 'No description'}</span>
                <span style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>
                  {[p.weight !== null ? `${p.weight} kg` : '', p.dimensions].filter(Boolean).join(' · ') || ''}
                </span>
                {p.cancel_reason && <span style={{ color: '#B42318', fontSize: 13 }}>{p.cancel_reason}</span>}
              </div>
            ))}
          </Section>

          <Section title="Notes">
            {d.notes ? (
              <pre style={{ whiteSpace: 'pre-wrap', font: 'inherit', fontSize: 14, margin: 0, background: 'var(--color-surface-2)', borderRadius: 12, padding: '10px 12px' }}>{d.notes}</pre>
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No notes.</div>
            )}
          </Section>

          <Section title="Proof of delivery">
            {d.proof_url ? (
              <a href={d.proof_url} target="_blank" rel="noreferrer">
                <img src={d.proof_url} alt="Proof of delivery" style={{ maxWidth: 260, maxHeight: 200, borderRadius: 12, border: '1px solid var(--color-border)' }} />
              </a>
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No photo uploaded.</div>
            )}
          </Section>

          <Section title="Rating">
            <RatingsList items={d.ratings} />
          </Section>
        </>
      )}

      {marking && d && (
        <ReasonModal
          title={marking === 'DELIVERED' ? 'Mark as delivered?' : 'Mark as cancelled?'}
          tone={marking === 'DELIVERED' ? 'green' : 'danger'}
          intro={
            <>
              {d.sender?.full_name ?? 'The sender'} will get a push notification and an email saying their delivery to {d.recipient.name} was{' '}
              {marking === 'DELIVERED' ? 'delivered' : 'cancelled'}. This can't be undone from the panel.
            </>
          }
          hint={
            marking === 'CANCELLED'
              ? 'The sender sees this reason. It is also added to the delivery notes and the activity log.'
              : 'Only the team sees this: it goes in the delivery notes and the activity log.'
          }
          confirmLabel={marking === 'DELIVERED' ? 'Mark delivered' : 'Mark cancelled'}
          onClose={() => setMarking(null)}
          onConfirm={async (reason) => {
            try {
              setD(await setDeliveryStatus(d.id, marking, reason));
              toast.success(marking === 'DELIVERED' ? 'Marked as delivered. The sender is being told.' : 'Marked as cancelled. The sender is being told.');
              setMarking(null);
              onChanged();
            } catch (err) {
              toast.error(errorMessage(err));
            }
          }}
        />
      )}
    </Modal>
  );
}
