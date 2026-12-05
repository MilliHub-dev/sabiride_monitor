import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorMessage } from '../../api/access';
import { decideVerification, getDocuments, getDriver, updateCar, updateDriver, type Car, type Documents, type DriverProfile as Profile } from '../../api/accounts';
import { Button, Chip, Field, Modal, Tabs, inputStyle } from '../../components/ui/Kit';
import { PERM, useCan } from '../../hooks/useCan';
import { toast } from '../../store/useToastStore';
import { formatDateTime, formatNaira } from '../../utils/format';
import { textareaStyle } from '../messages/shared';
import { AccountDetails, EditAccountModal, InboxList, Info, MessagesList, ProfileHeader, Stat, VerificationChip, confirmSwitch } from './shared';

type Tab = 'details' | 'car' | 'documents' | 'subscriptions' | 'messages';

export default function DriverProfile({ driverId, startTab = 'details', onClose, onChanged }: { driverId: string; startTab?: Tab; onClose: () => void; onChanged: () => void }) {
  const can = useCan();
  const navigate = useNavigate();
  const [p, setP] = useState<Profile | null>(null);
  const [tab, setTab] = useState<Tab>(startTab);
  const [editing, setEditing] = useState<'account' | 'car' | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getDriver(driverId).then(setP).catch((err) => toast.error(errorMessage(err)));
  }, [driverId]);
  useEffect(load, [load]);

  const changed = (next: Profile) => {
    setP(next);
    onChanged();
  };

  const run = async (fn: () => Promise<Profile>, done: string) => {
    setBusy(true);
    try {
      changed(await fn());
      toast.success(done);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const a = p?.account;
  const edit = !!a?.can_edit;
  const tabs: { key: Tab; label: string }[] = [
    { key: 'details', label: 'Details' },
    { key: 'car', label: 'Car' },
    ...(p?.can_verify ? [{ key: 'documents' as Tab, label: 'Documents' }] : []),
    { key: 'subscriptions', label: 'Subscriptions' },
    { key: 'messages', label: 'Messages' },
  ];

  return (
    <Modal title={a?.full_name ?? 'Driver'} onClose={onClose} width={820}>
      {!p || !a ? (
        <div className="skeleton" style={{ height: 320, borderRadius: 14 }} />
      ) : (
        <>
          <ProfileHeader
            account={a}
            chips={
              <>
                <Chip tone={p.is_online ? 'green' : 'grey'}>{p.is_online ? 'Online' : 'Offline'}</Chip>
                <Chip tone="blue">{p.driver_type === 0 ? 'Dispatch rider' : 'Ride driver'}</Chip>
                <VerificationChip status={p.verification.status} />
                {!p.has_push && <Chip>No push - app not registered</Chip>}
              </>
            }
            actions={
              <>
                {can(PERM.messagesSend) && (
                  <Button small tone="light" onClick={() => navigate('/messages', { state: { people: [{ id: a.user_id, name: a.full_name, email: a.email, phone: a.phone_number, kind: 'driver' }] } })}>
                    Message
                  </Button>
                )}
                {edit && (
                  <>
                    <Button small tone="light" onClick={() => setEditing('account')}>
                      Edit details
                    </Button>
                    <Button small tone={a.is_active ? 'danger' : 'green'} disabled={busy} onClick={() => confirmSwitch(a) && run(() => updateDriver(p.driver_id, { is_active: !a.is_active }), a.is_active ? 'Account switched off' : 'Account switched on')}>
                      {a.is_active ? 'Switch off' : 'Switch on'}
                    </Button>
                  </>
                )}
              </>
            }
          />
          {a.is_staff && !edit && <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 12 }}>This is a team account. Only superusers can change it here.</div>}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 10, marginBottom: 16 }}>
            <Stat label="Rides completed" value={p.rides ? p.rides.completed.toLocaleString() : '-'} />
            <Stat label="Cancelled" value={p.rides ? p.rides.cancelled.toLocaleString() : '-'} />
            <Stat label="Rating" value={p.rating_score ? p.rating_score.toFixed(1) : '-'} />
            <Stat label="Last ride" value={<span style={{ fontSize: 14 }}>{p.rides?.last_ride_at ? formatDateTime(p.rides.last_ride_at) : 'None yet'}</span>} />
          </div>

          <Tabs<Tab> tabs={tabs} value={tab} onChange={setTab} />

          {tab === 'details' && (
            <>
              <AccountDetails account={a} onReload={() => { load(); onChanged(); }} />
              <Info label="Driver type">
                {edit ? (
                  <select
                    aria-label="Driver type"
                    value={p.driver_type}
                    disabled={busy}
                    onChange={(e) => run(() => updateDriver(p.driver_id, { driver_type: Number(e.target.value) }), 'Driver type changed')}
                    style={{ ...inputStyle, height: 34, width: 180, cursor: 'pointer' }}
                  >
                    <option value={1}>Ride driver</option>
                    <option value={0}>Dispatch rider</option>
                  </select>
                ) : p.driver_type === 0 ? (
                  'Dispatch rider'
                ) : (
                  'Ride driver'
                )}
              </Info>
              <Info label="Driver since">{formatDateTime(p.date_joined)}</Info>
            </>
          )}

          {tab === 'car' && (
            <>
              {p.car ? (
                <>
                  <Info label="Car">{`${p.car.vehicle_manufacturer} ${p.car.vehicle_model} (${p.car.vehicle_year})`}</Info>
                  <Info label="Colour">{p.car.vehicle_color}</Info>
                  <Info label="Plate number">{p.car.plate_number}</Info>
                  <Info label="Passenger seats">{p.car.total_seats}</Info>
                  <Info label="Licence number">{p.car.driver_license_number}</Info>
                  <Info label="Licence expiry">{p.car.driver_license_expiry}</Info>
                  <Info label="Added">{p.car.registered_on ? formatDateTime(p.car.registered_on) : '-'}</Info>
                </>
              ) : (
                <div style={{ color: 'var(--color-text-muted)', fontSize: 14, padding: '8px 0' }}>No car details yet.</div>
              )}
              {edit && (
                <div style={{ marginTop: 14 }}>
                  <Button small tone="light" onClick={() => setEditing('car')}>
                    {p.car ? 'Edit car' : 'Add car'}
                  </Button>
                </div>
              )}
            </>
          )}

          {tab === 'documents' && p.can_verify && <DocumentsPanel profile={p} onDecided={load} onChanged={onChanged} />}

          {tab === 'subscriptions' &&
            (p.subscriptions.length ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr style={{ color: 'var(--color-text-secondary)', textAlign: 'left' }}>
                    <th style={{ padding: 8, fontWeight: 500 }}>Plan</th>
                    <th style={{ padding: 8, fontWeight: 500 }}>Price</th>
                    <th style={{ padding: 8, fontWeight: 500 }}>Started</th>
                    <th style={{ padding: 8, fontWeight: 500 }}>Ends</th>
                    <th style={{ padding: 8, fontWeight: 500 }} />
                  </tr>
                </thead>
                <tbody>
                  {p.subscriptions.map((s, i) => (
                    <tr key={i} style={{ borderTop: '1px solid var(--color-border)' }}>
                      <td style={{ padding: 8 }}>{s.plan}</td>
                      <td style={{ padding: 8 }}>{s.price === null ? 'Hidden' : formatNaira(s.price)}</td>
                      <td style={{ padding: 8 }}>{formatDateTime(s.start)}</td>
                      <td style={{ padding: 8 }}>{formatDateTime(s.end)}</td>
                      <td style={{ padding: 8 }}>{s.is_active ? <Chip tone="green">Active</Chip> : <Chip>Ended</Chip>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No subscriptions yet.</div>
            ))}
          {tab === 'subscriptions' && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>Latest 10. Changing subscriptions comes with the money batch.</div>}

          {tab === 'messages' && (
            <>
              <MessagesList items={p.messages} />
              <InboxList items={a.inbox} />
            </>
          )}

          {editing === 'account' && <EditAccountModal account={a} onClose={() => setEditing(null)} onSave={async (c) => changed(await updateDriver(p.driver_id, c))} />}
          {editing === 'car' && <CarModal car={p.car} onClose={() => setEditing(null)} onSave={async (c) => changed(await updateCar(p.driver_id, c))} />}
        </>
      )}
    </Modal>
  );
}

const CAR_FIELDS: { key: keyof Car; label: string }[] = [
  { key: 'vehicle_manufacturer', label: 'Make' },
  { key: 'vehicle_model', label: 'Model' },
  { key: 'vehicle_year', label: 'Year' },
  { key: 'vehicle_color', label: 'Colour' },
  { key: 'plate_number', label: 'Plate number' },
  { key: 'total_seats', label: 'Passenger seats' },
  { key: 'driver_license_number', label: 'Licence number' },
  { key: 'driver_license_expiry', label: 'Licence expiry' },
];

function CarModal({ car, onClose, onSave }: { car: Car | null; onClose: () => void; onSave: (c: Partial<Car>) => Promise<unknown> }) {
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(CAR_FIELDS.map((f) => [f.key, car?.[f.key] != null ? String(car[f.key]) : ''])));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const changes: Partial<Car> = {};
    for (const f of CAR_FIELDS) {
      const before = car?.[f.key] != null ? String(car[f.key]) : '';
      if (form[f.key] !== before || !car) (changes as Record<string, unknown>)[f.key] = f.key === 'total_seats' ? Number(form[f.key] || 0) || null : form[f.key];
    }
    if (!Object.keys(changes).length) return onClose();
    setBusy(true);
    try {
      await onSave(changes);
      toast.success('Car saved');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={car ? 'Edit car' : 'Add car'} onClose={onClose} width={560}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
        {CAR_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <input value={form[f.key]} type={f.key === 'total_seats' ? 'number' : 'text'} onChange={(e) => setForm((x) => ({ ...x, [f.key]: e.target.value }))} style={inputStyle} />
          </Field>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <Button tone="light" onClick={onClose}>
          Cancel
        </Button>
        <Button tone="green" onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </Modal>
  );
}

function DocumentsPanel({ profile, onDecided, onChanged }: { profile: Profile; onDecided: () => void; onChanged: () => void }) {
  const [docs, setDocs] = useState<Documents | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [big, setBig] = useState<{ url: string; label: string } | null>(null);

  useEffect(() => {
    if (profile.verification.status === 'not_submitted') return;
    getDocuments(profile.driver_id).then(setDocs).catch((err) => setError(errorMessage(err)));
  }, [profile.driver_id, profile.verification.status]);

  if (profile.verification.status === 'not_submitted') return <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>This driver has not sent any documents yet.</div>;
  if (error) return <div style={{ color: '#B42318', fontSize: 14 }}>{error}</div>;
  if (!docs) return <div className="skeleton" style={{ height: 240, borderRadius: 14 }} />;

  const decide = async (decision: 'approve' | 'reject') => {
    if (decision === 'approve' && !window.confirm(`Approve ${profile.account.full_name}? They will get an email saying their documents were accepted.`)) return;
    setBusy(true);
    try {
      await decideVerification(profile.driver_id, decision, decision === 'reject' ? reason : '');
      toast.success(decision === 'approve' ? 'Approved. The driver has been emailed.' : 'Rejected. The driver has been emailed the reason.');
      setRejecting(false);
      setReason('');
      onDecided();
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const v = profile.verification;
  return (
    <>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <VerificationChip status={v.status} />
        <span style={{ fontSize: 14 }}>
          NIN: <strong>{docs.nin}</strong>
        </span>
        <span style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>ID type: {docs.id_type ?? '-'}</span>
        <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>Sent {formatDateTime(v.submitted_at)}</span>
      </div>
      {v.comment && v.status !== 'approved' && (
        <div style={{ fontSize: 14, marginBottom: 12, color: '#B42318' }}>
          Last rejection reason: {v.comment}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
        {docs.documents.map((d) => (
          <figure key={d.key} style={{ margin: 0, border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden', background: 'var(--color-surface-2)' }}>
            {d.url ? (
              <button type="button" onClick={() => setBig({ url: d.url!, label: d.label })} style={{ display: 'block', width: '100%', padding: 0, border: 'none', cursor: 'zoom-in', background: 'transparent' }} aria-label={`Open ${d.label}`}>
                <img src={d.url} alt={d.label} style={{ display: 'block', width: '100%', height: 110, objectFit: 'cover' }} />
              </button>
            ) : (
              <div style={{ height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: 12, padding: 8, textAlign: 'center' }}>{d.error ?? 'Not sent'}</div>
            )}
            <figcaption style={{ padding: '6px 9px', fontSize: 12 }}>{d.label}</figcaption>
          </figure>
        ))}
      </div>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '8px 0 16px' }}>Links work for {docs.link_minutes} minutes. Reopen the profile to refresh them. Opening documents is recorded in the activity log.</div>

      {rejecting ? (
        <div style={{ border: '1px solid var(--color-border)', borderRadius: 14, padding: 14 }}>
          <Field label="Why are you rejecting? This goes in the driver's email.">
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} style={textareaStyle} placeholder="e.g. The licence photo is blurry. Please retake it in good light." />
          </Field>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button tone="light" onClick={() => setRejecting(false)}>
              Back
            </Button>
            <Button tone="danger" disabled={busy || !reason.trim()} onClick={() => decide('reject')}>
              Reject and email driver
            </Button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          {v.status !== 'rejected' && (
            <Button tone="light" disabled={busy} onClick={() => setRejecting(true)}>
              Reject…
            </Button>
          )}
          {v.status !== 'approved' && (
            <Button tone="green" disabled={busy} onClick={() => decide('approve')}>
              Approve
            </Button>
          )}
          {v.status === 'rejected' && (
            <Button tone="light" disabled={busy} onClick={() => setRejecting(true)}>
              Change reason
            </Button>
          )}
        </div>
      )}

      {big && (
        <Modal title={big.label} onClose={() => setBig(null)} width={900}>
          <img src={big.url} alt={big.label} style={{ display: 'block', maxWidth: '100%', margin: '0 auto', borderRadius: 10 }} />
          <div style={{ textAlign: 'right', marginTop: 10 }}>
            <a href={big.url} target="_blank" rel="noreferrer" style={{ fontSize: 14 }}>
              Open in a new tab
            </a>
          </div>
        </Modal>
      )}
    </>
  );
}
