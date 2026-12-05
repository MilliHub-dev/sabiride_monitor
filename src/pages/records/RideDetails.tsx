import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../../api/access';
import { PROGRESS, RIDE_STATUS, cancelRides, getRide, type RideDetail } from '../../api/records';
import { Button, Chip, Modal } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { dash, formatDateTime } from '../../utils/format';
import { Info } from '../people/shared';
import { PaymentLine, RatingsList, ReasonModal, Section, shortId } from './shared';

const SERVICE: Record<string, string> = { standard: 'Standard', shared: 'Shared', group: 'Group', dispatch: 'Dispatch', luxury: 'Luxury' };

export default function RideDetails({ rideId, onClose, onChanged }: { rideId: string; onClose: () => void; onChanged: () => void }) {
  const [r, setR] = useState<RideDetail | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(() => {
    getRide(rideId).then(setR).catch((err) => toast.error(errorMessage(err)));
  }, [rideId]);
  useEffect(load, [load]);

  const status = r ? RIDE_STATUS[r.status] ?? { label: r.status, tone: 'grey' as const } : null;

  return (
    <Modal title={`Ride ${shortId(rideId)}`} onClose={onClose} width={820}>
      {!r || !status ? (
        <div className="skeleton" style={{ height: 320, borderRadius: 14 }} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Chip tone={status.tone}>{status.label}</Chip>
              <Chip tone="blue">{SERVICE[r.service_type] ?? r.service_type}</Chip>
              {r.option === 'schedule' && <Chip>Scheduled for {formatDateTime(r.schedule_on)}</Chip>}
              {r.money_hidden && <Chip>Amounts hidden for your role</Chip>}
            </span>
            {r.can_cancel && (
              <Button small tone="danger" onClick={() => setCancelling(true)}>
                Cancel ride
              </Button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0 28px', marginTop: 12 }}>
            <div>
              <Info label="Booked">{formatDateTime(r.created_at)}</Info>
              <Info label="Last change">{formatDateTime(r.updated_at)}</Info>
              {r.invite_code && <Info label="Invite code">{r.invite_code}</Info>}
              <Info label="Ride ID">
                <code style={{ fontSize: 12 }}>{r.id}</code>
              </Info>
            </div>
            <div>
              <Info label="Driver">{r.driver ? `${r.driver.full_name} · ${dash(r.driver.phone_number)}` : 'No driver yet'}</Info>
              {r.driver?.car && <Info label="Car">{`${r.driver.car}${r.driver.plate ? ` · ${r.driver.plate}` : ''}`}</Info>}
              <Info label="Booked by">{r.host ? `${r.host.full_name} · ${dash(r.host.phone_number)}` : '-'}</Info>
              <Info label="State">{dash(r.host?.state)}</Info>
            </div>
          </div>

          <Section title={r.participants.length > 1 ? `Passengers (${r.participants.length})` : 'Passenger'}>
            {r.participants.map((p) => (
              <div key={p.id} style={{ border: '1px solid var(--color-border)', borderRadius: 14, padding: '10px 14px', marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <strong style={{ fontWeight: 600 }}>
                    {p.passenger?.full_name ?? 'Unknown'}
                    <span style={{ fontWeight: 400, color: 'var(--color-text-muted)', fontSize: 13 }}>
                      {' '}
                      {dash(p.passenger?.phone_number)}
                      {p.is_host && r.participants.length > 1 ? ' · booked the ride' : ''}
                    </span>
                  </strong>
                  <Chip tone={p.progress === 'completed' ? 'green' : p.progress === 'cancelled' ? 'red' : 'blue'}>{PROGRESS[p.progress] ?? p.progress}</Chip>
                </div>
                <div style={{ fontSize: 14, marginTop: 6, display: 'grid', gap: 3 }}>
                  <span>
                    <span style={{ color: 'var(--color-text-muted)' }}>From </span>
                    {p.pickup || '-'}
                    <span style={{ color: 'var(--color-text-muted)' }}> to </span>
                    {p.destination || '-'}
                  </span>
                  <span style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>
                    {p.start_on ? `Started ${formatDateTime(p.start_on)}` : 'Not started'}
                    {p.end_on ? ` · ended ${formatDateTime(p.end_on)}` : ''}
                    {p.minutes !== null ? ` · ${p.minutes} min` : ''}
                  </span>
                  <span>
                    <PaymentLine payment={p.payment} moneyHidden={r.money_hidden} />
                  </span>
                </div>
              </div>
            ))}
          </Section>

          <Section title="Rating">
            <RatingsList items={r.ratings} />
          </Section>
        </>
      )}

      {cancelling && r && (
        <ReasonModal
          title="Cancel this ride?"
          intro={
            <>
              Ride <strong>{shortId(r.id)}</strong> for {r.host?.full_name ?? 'this passenger'} will be cancelled
              {r.driver ? ' the same way as when the driver cancels it' : ''}. This can't be undone.
            </>
          }
          hint="Saved in the activity log with your name."
          confirmLabel="Cancel ride"
          onClose={() => setCancelling(false)}
          onConfirm={async (reason) => {
            try {
              const res = await cancelRides([r.id], reason);
              if (res.cancelled) toast.success('Ride cancelled.');
              else if (res.failed.length) toast.error(`Could not cancel: ${res.failed[0].error}`);
              else toast.error('This ride had already finished.');
              setCancelling(false);
              load();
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
