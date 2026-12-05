import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../api/access';
import { getPassenger, updatePassenger, type PassengerProfile as Profile } from '../../api/accounts';
import { Button, Chip, Modal, Tabs } from '../../components/ui/Kit';
import { PERM, useCan } from '../../hooks/useCan';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { AccountDetails, EditAccountModal, InboxList, MessagesList, ProfileHeader, Stat, confirmSwitch } from './shared';

type Tab = 'details' | 'messages';

export default function PassengerProfile({ passengerId, onClose, onChanged }: { passengerId: string; onClose: () => void; onChanged: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  const [p, setP] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>('details');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getPassenger(passengerId).then(setP).catch((err) => toast.error(errorMessage(err)));
  }, [passengerId]);
  useEffect(load, [load]);

  const changed = (next: Profile) => {
    setP(next);
    onChanged();
  };
  const a = p?.account;

  return (
    <Modal title={a?.full_name ?? 'Passenger'} onClose={onClose} width={760}>
      {!p || !a ? (
        <div className="skeleton" style={{ height: 300, borderRadius: 14 }} />
      ) : (
        <>
          <ProfileHeader
            account={a}
            chips={
              <>
                <Chip tone={p.is_online ? 'green' : 'grey'}>{p.is_online ? 'Online' : 'Offline'}</Chip>
                {!p.has_push && <Chip>No push - app not registered</Chip>}
              </>
            }
            actions={
              <>
                {can(PERM.messagesSend) && (
                  <Button small tone="light" onClick={() => navigate('/messages', { state: { people: [{ id: a.user_id, name: a.full_name, email: a.email, phone: a.phone_number, kind: 'passenger' }] } })}>
                    Message
                  </Button>
                )}
                {a.can_edit && (
                  <>
                    <Button small tone="light" onClick={() => setEditing(true)}>
                      Edit details
                    </Button>
                    <Button
                      small
                      tone={a.is_active ? 'danger' : 'green'}
                      disabled={busy}
                      onClick={async () => {
                        if (!confirmSwitch(a)) return;
                        setBusy(true);
                        try {
                          changed(await updatePassenger(p.passenger_id, { is_active: !a.is_active }));
                          toast.success(a.is_active ? 'Account switched off' : 'Account switched on');
                        } catch (err) {
                          toast.error(errorMessage(err));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {a.is_active ? 'Switch off' : 'Switch on'}
                    </Button>
                  </>
                )}
              </>
            }
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 10, marginBottom: 16 }}>
            <Stat label="Rides booked" value={p.rides ? p.rides.total.toLocaleString() : '-'} />
            <Stat label="Completed" value={p.rides ? p.rides.completed.toLocaleString() : '-'} />
            <Stat label="Cancelled" value={p.rides ? p.rides.cancelled.toLocaleString() : '-'} />
            <Stat label="Last ride" value={<span style={{ fontSize: 14 }}>{p.rides?.last_ride_at ? formatDateTime(p.rides.last_ride_at) : 'None yet'}</span>} />
          </div>
          <Tabs<Tab> tabs={[{ key: 'details', label: 'Details' }, { key: 'messages', label: 'Messages' }]} value={tab} onChange={setTab} />
          {tab === 'details' && <AccountDetails account={a} onReload={() => { load(); onChanged(); }} />}
          {tab === 'messages' && (
            <>
              <MessagesList items={p.messages} />
              <InboxList items={a.inbox} />
            </>
          )}
          {editing && <EditAccountModal account={a} onClose={() => setEditing(false)} onSave={async (c) => changed(await updatePassenger(p.passenger_id, c))} />}
        </>
      )}
    </Modal>
  );
}
