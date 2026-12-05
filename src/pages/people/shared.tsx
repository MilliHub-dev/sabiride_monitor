import { useState, type ReactNode } from 'react';
import { errorMessage } from '../../api/access';
import { APP_MODE, NIGERIA_STATES, type Account, type AccountChanges, type RecentMessage, type VerificationStatus } from '../../api/accounts';
import { Button, Chip, Field, Modal, inputStyle } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { AppModeModal, IdentityModal } from './IdentityModal';

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 }}>
      <span style={{ width: 150, flexShrink: 0, color: 'var(--color-text-muted)' }}>{label}</span>
      <span style={{ minWidth: 0, wordBreak: 'break-word' }}>{children ?? '-'}</span>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div style={{ background: 'var(--color-surface-2)', borderRadius: 14, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 600 }}>{value}</div>
    </div>
  );
}

const V: Record<VerificationStatus, { label: string; tone: 'grey' | 'green' | 'amber' | 'red' }> = {
  not_submitted: { label: 'No documents', tone: 'grey' },
  pending: { label: 'Documents waiting', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
};

export function VerificationChip({ status }: { status: VerificationStatus }) {
  return <Chip tone={V[status].tone}>{V[status].label}</Chip>;
}

export function MessagesList({ items }: { items: RecentMessage[] }) {
  if (!items.length) return <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>Nothing sent from the panel yet.</div>;
  return (
    <div>
      {items.map((m, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 }}>
          <span>
            <span style={{ textTransform: 'capitalize' }}>{m.what}</span>
            <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}> · {m.channel === 'sms' ? 'SMS' : m.channel}</span>
            {m.error && <div style={{ color: '#B42318', fontSize: 12 }}>{m.error}</div>}
          </span>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', whiteSpace: 'nowrap' }}>
            {m.status === 'sent' ? <Chip tone="green">Sent</Chip> : <Chip tone="red">Failed</Chip>}
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{formatDateTime(m.created_at)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function ProfileHeader({ account, chips, actions }: { account: Account; chips: ReactNode; actions: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
      <span style={{ width: 54, height: 54, borderRadius: '50%', background: account.is_active ? 'var(--color-primary-light)' : '#E5E7EB', color: account.is_active ? 'var(--color-primary-dark)' : '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 18, flexShrink: 0 }}>
        {initials(account.full_name)}
      </span>
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          {account.email}
          {account.phone_number && ` · ${account.phone_number}`}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
          {!account.is_active && <Chip tone="red">Switched off</Chip>}
          {account.is_staff && <Chip tone="dark">Team member</Chip>}
          {chips}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>
    </div>
  );
}

export function AccountDetails({ account, onReload }: { account: Account; onReload?: () => void }) {
  const [viewingCheck, setViewingCheck] = useState(false);
  const [switching, setSwitching] = useState(false);
  const link = { border: 'none', background: 'none', padding: 0, marginLeft: 10, color: 'var(--color-primary-dark)', cursor: 'pointer', font: 'inherit', fontSize: 13 } as const;
  const canSwitch = account.can_edit && (account.app_modes ?? []).some((m) => m !== account.active_profile_type);
  return (
    <>
      <Info label="Name">{account.full_name}</Info>
      <Info label="Email">{account.email}</Info>
      <Info label="Phone">{account.phone_number}</Info>
      <Info label="Gender">{account.gender === 'F' ? 'Female' : account.gender === 'M' ? 'Male' : account.gender}</Info>
      <Info label="State">
        {account.state ?? '-'}
        {account.state && !account.state_standard && <span style={{ color: '#8A5300', fontSize: 12 }}> · not a recognised state, so state alerts miss them</span>}
      </Info>
      <Info label="Address">{account.address}</Info>
      <Info label="Country">{account.country}</Info>
      <Info label="Points">{account.total_points.toLocaleString()}</Info>
      <Info label="Identity check">
        {account.identity ? (account.identity.is_verified ? 'Passed' : 'Not passed') : account.identity_checked ? 'Passed' : 'Not done'}
        {account.identity && (
          <button style={link} onClick={() => setViewingCheck(true)}>
            View
          </button>
        )}
      </Info>
      <Info label="App mode">
        {APP_MODE[account.active_profile_type] ?? account.active_profile_type}
        {canSwitch && onReload && (
          <button style={link} onClick={() => setSwitching(true)}>
            Switch
          </button>
        )}
      </Info>
      <Info label="Joined">{formatDateTime(account.joined)}</Info>
      <Info label="Last signed in">{account.last_login ? formatDateTime(account.last_login) : 'Never'}</Info>
      {viewingCheck && account.identity && <IdentityModal check={account.identity} name={account.full_name} canDecide onClose={() => setViewingCheck(false)} onDecided={() => onReload?.()} />}
      {switching && <AppModeModal account={account} onClose={() => setSwitching(false)} onDone={() => onReload?.()} />}
    </>
  );
}

/** What the person sees in their app's notification list. */
export function InboxList({ items }: { items?: { message: string; created_at: string | null }[] }) {
  return (
    <div style={{ marginTop: 18 }}>
      <h3 style={{ fontSize: 14, margin: '0 0 6px' }}>In their app's notification list</h3>
      {!items?.length ? (
        <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>Nothing yet.</div>
      ) : (
        items.map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 }}>
            <span>{m.message}</span>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>{formatDateTime(m.created_at)}</span>
          </div>
        ))
      )}
    </div>
  );
}

/** Edit name, phone, gender, state, address, country. */
export function EditAccountModal({ account, onClose, onSave }: { account: Account; onClose: () => void; onSave: (changes: AccountChanges) => Promise<unknown> }) {
  const [form, setForm] = useState({
    first_name: account.first_name,
    last_name: account.last_name,
    phone_number: account.phone_number ?? '',
    gender: account.gender,
    state: account.state_standard ?? '',
    address: account.address ?? '',
    country: account.country ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    const before: Record<string, string> = { first_name: account.first_name, last_name: account.last_name, phone_number: account.phone_number ?? '', gender: account.gender, state: account.state_standard ?? '', address: account.address ?? '', country: account.country ?? '' };
    const changes = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== before[k])) as AccountChanges;
    if (!Object.keys(changes).length) return onClose();
    setBusy(true);
    try {
      await onSave(changes);
      toast.success('Details saved');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Edit ${account.full_name}`} onClose={onClose} width={560}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
        <Field label="First name">
          <input value={form.first_name} onChange={set('first_name')} style={inputStyle} />
        </Field>
        <Field label="Last name">
          <input value={form.last_name} onChange={set('last_name')} style={inputStyle} />
        </Field>
        <Field label="Phone">
          <input value={form.phone_number} onChange={set('phone_number')} style={inputStyle} />
        </Field>
        <Field label="Gender">
          <select value={form.gender} onChange={set('gender')} style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="M">Male</option>
            <option value="F">Female</option>
          </select>
        </Field>
        <Field label="State" hint={account.state && !account.state_standard ? `Currently typed as "${account.state}"` : undefined}>
          <select value={form.state} onChange={set('state')} style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="">Not set</option>
            {NIGERIA_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Country">
          <input value={form.country} onChange={set('country')} style={inputStyle} />
        </Field>
      </div>
      <Field label="Address">
        <input value={form.address} onChange={set('address')} style={inputStyle} />
      </Field>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 14 }}>Email cannot be changed here because people sign in with it.</div>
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

/** Switch an account off or on, with a plain warning. Returns true if the person confirmed. */
export function confirmSwitch(account: Account) {
  if (account.is_active) {
    return window.confirm(`Switch off ${account.full_name}'s account? They are blocked from the app until it is switched back on. Nothing is deleted.`);
  }
  return window.confirm(`Switch on ${account.full_name}'s account? They can sign in again. If they never activated their account, this activates it too.`);
}
