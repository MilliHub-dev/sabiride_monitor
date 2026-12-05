import { useCallback, useEffect, useMemo, useState } from 'react';
import { errorMessage } from '../api/access';
import { naira } from '../api/money';
import { getFare, saveFare, type Fare } from '../api/pricing';
import { Button, Field } from '../components/ui/Kit';
import { PERM, useCan } from '../hooks/useCan';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';
import { Card, Notice, NumInput, ReadOnlyNote, grid, str, toNum } from './pricing/shared';

type Key = Exclude<keyof Fare, 'id' | 'fare_title' | 'updated_at'>;

const MONEY: { key: Key; label: string; hint?: string }[] = [
  { key: 'base_charge', label: 'Base charge', hint: 'Every trip starts at this' },
  { key: 'cost_per_km', label: 'Per kilometre' },
  { key: 'cost_per_min', label: 'Per minute' },
  { key: 'service_fee', label: 'Service fee', hint: 'Sabi Ride’s charge, added to every trip' },
];
const LIMITS: { key: Key; label: string; hint?: string }[] = [
  { key: 'minimum_fare', label: 'Lowest fare', hint: 'No trip costs less than this' },
  { key: 'maximum_fare', label: 'Highest fare', hint: 'No trip costs more than this' },
  { key: 'driver_debt_floor', label: 'Driver debt limit', hint: 'How far below ₦0 a driver’s wallet can go before they can’t go online' },
];
const RIDE_TYPES: { key: Key; label: string }[] = [
  { key: 'standard_multiplier', label: 'Standard' },
  { key: 'shared_multiplier', label: 'Shared' },
  { key: 'group_multiplier', label: 'Group' },
  { key: 'dispatch_multiplier', label: 'Dispatch (deliveries)' },
  { key: 'luxury_multiplier', label: 'Luxury' },
];
const ALL: Key[] = [...MONEY, ...LIMITS, ...RIDE_TYPES].map((f) => f.key).concat('peak_hour_multiplier');

/** The app's own sum (sabigo FareService), for a normal-demand trip outside pricing zones. */
function price(f: Record<Key, number>, km: number, min: number, typeKey: Key, peak: boolean) {
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const up100 = (x: number) => Math.ceil(x / 100 - 1e-9) * 100;
  let amount = r2(f.base_charge + r2(f.cost_per_km * km) + r2(f.cost_per_min * min));
  if (peak) amount = r2(amount * f.peak_hour_multiplier);
  amount = up100(amount * f[typeKey]);
  amount = up100(amount + f.service_fee);
  return Math.min(Math.max(amount, f.minimum_fare), f.maximum_fare);
}

function Change({ before, after }: { before: number; after: number }) {
  if (before === after) return <span>{naira(after)}</span>;
  const pct = before ? Math.round(((after - before) / before) * 100) : 0;
  return (
    <span>
      <span style={{ textDecoration: 'line-through', color: 'var(--color-text-muted)', marginRight: 6 }}>{naira(before)}</span>
      <strong style={{ fontWeight: 600 }}>{naira(after)}</strong>
      <span style={{ fontSize: 12, marginLeft: 6, color: after > before ? '#B42318' : '#067647' }}>
        {pct > 0 ? '+' : ''}
        {pct}%
      </span>
    </span>
  );
}

export default function Fares() {
  const can = useCan();
  const canManage = can(PERM.pricingManage);
  const [fare, setFare] = useState<Fare | null>(null);
  const [missing, setMissing] = useState(false);
  const [otherRows, setOtherRows] = useState(0);
  const [form, setForm] = useState<Record<Key, string>>({} as Record<Key, string>);
  const [title, setTitle] = useState('');
  const [km, setKm] = useState('5');
  const [mins, setMins] = useState('15');
  const [busy, setBusy] = useState(false);

  const fill = (f: Fare | null, others: number) => {
    setFare(f);
    setMissing(!f);
    setOtherRows(others);
    setTitle(f?.fare_title ?? 'Sabi fares');
    setForm(Object.fromEntries(ALL.map((k) => [k, str(f ? f[k] : k.endsWith('multiplier') ? 1 : k === 'minimum_fare' ? 150 : k === 'maximum_fare' ? 50000 : k === 'driver_debt_floor' ? 1500 : 0)])) as Record<Key, string>);
  };
  const load = useCallback(() => {
    getFare()
      .then((r) => fill(r.fare, r.other_rows))
      .catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  const next = useMemo(() => Object.fromEntries(ALL.map((k) => [k, toNum(form[k] ?? '')])) as Record<Key, number>, [form]);
  const problems: string[] = [];
  ALL.forEach((k) => {
    if (!Number.isFinite(next[k])) problems.push('Fill in every box with a number.');
  });
  RIDE_TYPES.concat({ key: 'peak_hour_multiplier', label: 'Busy hours' }).forEach((t) => {
    if (next[t.key] < 0.1 || next[t.key] > 100) problems.push(`${t.label} must be between 0.1 and 100.`);
  });
  if (next.maximum_fare <= next.minimum_fare) problems.push('The highest fare must be more than the lowest fare.');
  if (next.minimum_fare <= 0) problems.push('The lowest fare must be more than ₦0.');
  const uniqueProblems = Array.from(new Set(problems));
  const changes = fare ? ALL.filter((k) => next[k] !== fare[k]) : ALL;
  const dirty = changes.length > 0 || (fare !== null && title.trim() !== fare.fare_title);

  if (!fare && !missing) return <div style={{ padding: 24 }}><div className="skeleton" style={{ height: 420, borderRadius: 16 }} /></div>;

  const box = (f: { key: Key; label: string; hint?: string }, money = true) => (
    <Field key={f.key} label={f.label} hint={f.hint}>
      <NumInput value={form[f.key] ?? ''} onChange={(v) => setForm({ ...form, [f.key]: v })} prefix={money ? '₦' : undefined} disabled={!canManage} ariaLabel={f.label} />
    </Field>
  );
  const kmN = Math.max(0, toNum(km) || 0);
  const minN = Math.max(0, toNum(mins) || 0);
  const showPreview = uniqueProblems.length === 0;

  return (
    <div style={{ padding: 24 }}>
      {!canManage && <ReadOnlyNote />}
      {missing && <Notice tone="danger">No fare prices are set up, so the app can't price trips. Fill these in and save.</Notice>}
      {otherRows > 0 && <Notice tone="warn">There {otherRows === 1 ? 'is 1 older fare price' : `are ${otherRows} older fare prices`} in the Django admin. The app ignores them and uses this one, the most recently changed.</Notice>}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1.2fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div>
          <Card title="Trip price" note="Base charge + distance + time, then the ride type, then the service fee.">
            <div style={grid(170)}>{MONEY.map((f) => box(f))}</div>
          </Card>
          <Card title="Ride types" note="The trip price is multiplied by this. 1 = no change, 0.75 = 25% cheaper, 2 = double.">
            <div style={grid(150)}>{RIDE_TYPES.map((f) => box(f, false))}</div>
          </Card>
          <Card title="Busy hours" note="Applied 7–10am and 4–7pm, on top of the ride type.">
            <div style={{ maxWidth: 220 }}>{box({ key: 'peak_hour_multiplier', label: 'Busy-hour multiplier' }, false)}</div>
            {next.peak_hour_multiplier >= 3 && <Notice tone="warn">Busy-hour trips will cost {next.peak_hour_multiplier}× the normal price.</Notice>}
          </Card>
          <Card title="Limits">
            <div style={grid(170)}>{LIMITS.map((f) => box(f))}</div>
          </Card>
        </div>
        <div style={{ position: 'sticky', top: 16 }}>
          <Card title="Example trip" note="What a passenger would pay, outside pricing zones and with normal demand.">
            <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
              <Field label="Distance">
                <NumInput value={km} onChange={setKm} suffix="km" width={120} />
              </Field>
              <Field label="Time">
                <NumInput value={mins} onChange={setMins} suffix="min" width={120} />
              </Field>
            </div>
            {showPreview ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr style={{ color: 'var(--color-text-muted)', fontSize: 12, textAlign: 'left' }}>
                    <th style={{ padding: '6px 0', fontWeight: 500 }}>Ride type</th>
                    <th style={{ padding: '6px 0', fontWeight: 500 }}>Normal</th>
                    <th style={{ padding: '6px 0', fontWeight: 500 }}>Busy hours</th>
                  </tr>
                </thead>
                <tbody>
                  {RIDE_TYPES.map((t) => (
                    <tr key={t.key} style={{ borderTop: '1px solid var(--color-border)' }}>
                      <td style={{ padding: '8px 0' }}>{t.label}</td>
                      <td style={{ padding: '8px 4px 8px 0' }}>{fare ? <Change before={price(fare, kmN, minN, t.key, false)} after={price(next, kmN, minN, t.key, false)} /> : naira(price(next, kmN, minN, t.key, false))}</td>
                      <td style={{ padding: '8px 0' }}>{fare ? <Change before={price(fare, kmN, minN, t.key, true)} after={price(next, kmN, minN, t.key, true)} /> : naira(price(next, kmN, minN, t.key, true))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Notice tone="danger">{uniqueProblems.join(' ')}</Notice>
            )}
            {canManage && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <Button tone="light" disabled={!dirty || busy} onClick={() => fill(fare, otherRows)}>
                  Undo
                </Button>
                <Button
                  tone="green"
                  disabled={!dirty || !showPreview || busy}
                  onClick={async () => {
                    if (!window.confirm(missing ? 'Save these fare prices? The app starts using them straight away.' : `Change ${changes.length} price setting${changes.length === 1 ? '' : 's'}? New trips are priced with them straight away.`)) return;
                    setBusy(true);
                    try {
                      const body: Partial<Fare> = { fare_title: title.trim() || 'Sabi fares' };
                      changes.forEach((k) => ((body as Record<string, number>)[k] = next[k]));
                      const r = await saveFare(body);
                      fill(r.fare, r.other_rows);
                      toast.success('Fare prices saved.');
                    } catch (err) {
                      toast.error(errorMessage(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Save fare prices
                </Button>
              </div>
            )}
            {fare && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>Last changed {formatDateTime(fare.updated_at)}</div>}
          </Card>
        </div>
      </div>
    </div>
  );
}
