import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import { getReferralSettings, resolveReferralCopies, saveReferralSettings, type ReferralSettings as Settings, type ReferralState } from '../api/pricing';
import { Button, Field } from '../components/ui/Kit';
import { PERM, useCan } from '../hooks/useCan';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';
import { Card, Notice, NumInput, ReadOnlyNote, Toggle, grid, str, toNum } from './pricing/shared';

type Key = 'signup_points_for_referrer' | 'signup_points_for_referred' | 'first_ride_points_for_referrer' | 'first_ride_points_for_referred' | 'max_referrals_per_month';
const KEYS: Key[] = ['signup_points_for_referrer', 'signup_points_for_referred', 'first_ride_points_for_referrer', 'first_ride_points_for_referred', 'max_referrals_per_month'];

function Values({ s }: { s: Settings }) {
  const row = (label: string, value: string) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '3px 0' }}>
      <span style={{ color: 'var(--color-text-muted)' }}>{label}</span>
      <span>{value}</span>
    </div>
  );
  return (
    <div>
      {row('Sign-up: person who invited', `${s.signup_points_for_referrer} points`)}
      {row('Sign-up: new user', `${s.signup_points_for_referred} points`)}
      {row('First ride: person who invited', `${s.first_ride_points_for_referrer} points`)}
      {row('First ride: new user', `${s.first_ride_points_for_referred} points`)}
      {row('Monthly limit', `${s.max_referrals_per_month} people`)}
      {row('Programme', s.is_active ? 'On' : 'Off')}
    </div>
  );
}

export default function ReferralSettings() {
  const can = useCan();
  const canManage = can(PERM.pricingManage);
  const [state, setState] = useState<ReferralState | null>(null);
  const [form, setForm] = useState<Record<Key, string>>({} as Record<Key, string>);
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const fill = (r: ReferralState) => {
    setState(r);
    setForm(Object.fromEntries(KEYS.map((k) => [k, str(r.settings[k])])) as Record<Key, string>);
    setActive(r.settings.is_active);
  };
  const load = useCallback(() => {
    getReferralSettings().then(fill).catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  if (!state) return <div style={{ padding: 24 }}><div className="skeleton" style={{ height: 320, borderRadius: 16 }} /></div>;
  const s = state.settings;
  const next = Object.fromEntries(KEYS.map((k) => [k, toNum(form[k] ?? '')])) as Record<Key, number>;
  const valid = KEYS.every((k) => next[k] >= 0) && Number.isInteger(next.max_referrals_per_month);
  const dirty = KEYS.some((k) => next[k] !== s[k]) || active !== s.is_active;

  const box = (k: Key, label: string, suffix = 'points') => (
    <Field label={label}>
      <NumInput value={form[k] ?? ''} onChange={(v) => setForm({ ...form, [k]: v })} suffix={suffix} disabled={!canManage} ariaLabel={label} />
    </Field>
  );

  const keep = async (id: string, label: string) => {
    if (!window.confirm(`Use the ${label} values from now on, and remove the other copy? The app reads only one set.`)) return;
    setBusy(true);
    try {
      fill(await resolveReferralCopies(id));
      toast.success('Done. There is now one set of referral settings.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: 24, maxWidth: 900 }}>
      {!canManage && <ReadOnlyNote />}
      {state.unused_copies.length > 0 && (
        <Card title="Two sets of referral settings were found">
          <Notice tone="warn">
            Because of an old fault, the app has been using the set on the left. The set on the right was probably made in the Django admin, but the app never read it. Choose which values to keep.
          </Notice>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            <div style={{ border: '2px solid var(--color-primary)', borderRadius: 14, padding: '12px 14px' }}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Used by the app until now</div>
              <Values s={s} />
              {canManage && (
                <div style={{ marginTop: 10 }}>
                  <Button small tone="light" disabled={busy} onClick={() => keep(s.id, 'current')}>
                    Keep these
                  </Button>
                </div>
              )}
            </div>
            {state.unused_copies.map((c) => (
              <div key={c.id} style={{ border: '1px solid var(--color-border)', borderRadius: 14, padding: '12px 14px' }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Not used (last changed {formatDateTime(c.updated_at)})</div>
                <Values s={c} />
                {canManage && (
                  <div style={{ marginTop: 10 }}>
                    <Button small tone="green" disabled={busy} onClick={() => keep(c.id, 'unused')}>
                      Use these instead
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
      <Card title="Referral points" note="Points a person earns for inviting someone, and points the new person gets.">
        <Toggle checked={active} onChange={setActive} label={active ? 'Referral programme is on' : 'Referral programme is off: no points are given'} disabled={!canManage} />
        <h3 style={{ fontSize: 14, margin: '4px 0 10px' }}>When the new person signs up</h3>
        <div style={grid(200)}>
          {box('signup_points_for_referrer', 'Person who invited them')}
          {box('signup_points_for_referred', 'The new person')}
        </div>
        <h3 style={{ fontSize: 14, margin: '4px 0 10px' }}>When the new person finishes their first ride</h3>
        <div style={grid(200)}>
          {box('first_ride_points_for_referrer', 'Person who invited them')}
          {box('first_ride_points_for_referred', 'The new person')}
        </div>
        <div style={{ maxWidth: 260 }}>{box('max_referrals_per_month', 'Most people one person can invite a month', 'people')}</div>
        {canManage && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button tone="light" disabled={!dirty || busy} onClick={() => fill(state)}>
              Undo
            </Button>
            <Button
              tone="green"
              disabled={!dirty || !valid || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  fill(await saveReferralSettings({ ...next, is_active: active }));
                  toast.success('Referral settings saved.');
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Save
            </Button>
          </div>
        )}
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>Last changed {formatDateTime(s.updated_at)}</div>
      </Card>
    </div>
  );
}
