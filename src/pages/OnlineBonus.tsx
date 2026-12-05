import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import { naira } from '../api/money';
import { getAccruals, getOnlineBonus, saveOnlineBonus, type Accrual, type OnlineBonus as BonusData } from '../api/pricing';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Button, Field } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { PERM, useCan } from '../hooks/useCan';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';
import { Stat } from './people/shared';
import { Card, Notice, NumInput, ReadOnlyNote, Toggle, grid, str, toNum } from './pricing/shared';

const columns: Column<Accrual>[] = [
  { key: 'driver', header: 'Driver', render: (a) => a.driver.full_name },
  { key: 'phone', header: 'Phone', render: (a) => a.driver.phone_number ?? '-' },
  {
    key: 'progress',
    header: 'Toward next payment',
    render: (a) => (
      <div style={{ minWidth: 160 }}>
        <div style={{ fontSize: 13 }}>{a.accrued_hours} h</div>
        <div style={{ height: 6, borderRadius: 3, background: 'var(--color-surface-2)', marginTop: 4, overflow: 'hidden' }}>
          <div style={{ width: `${Math.round(a.progress * 100)}%`, height: '100%', background: 'var(--color-primary)', borderRadius: 3 }} />
        </div>
      </div>
    ),
  },
  { key: 'paid', header: 'Paid so far', render: (a) => `${naira(a.total_paid)} · ${a.payments_made} payment${a.payments_made === 1 ? '' : 's'}` },
  { key: 'lifetime', header: 'Online in total', render: (a) => `${a.lifetime_hours.toLocaleString()} h` },
  { key: 'seen', header: 'Last counted', render: (a) => formatDateTime(a.last_sampled_at) },
  { key: 'last', header: 'Last paid', render: (a) => (a.last_paid_at ? formatDateTime(a.last_paid_at) : 'Never') },
];

export default function OnlineBonus() {
  const can = useCan();
  const canManage = can(PERM.pricingManage);
  const [data, setData] = useState<BonusData | null>(null);
  const [amount, setAmount] = useState('');
  const [hours, setHours] = useState('');
  const [perDay, setPerDay] = useState('');
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const fetcher = useCallback((params: Record<string, string | number>) => getAccruals(params), []);
  const list = useFilteredList<Accrual>(fetcher, { order: 'accrued' });

  const fill = (d: BonusData) => {
    setData(d);
    setAmount(str(d.settings.amount));
    setHours(str(d.settings.period_hours));
    setPerDay(str(d.settings.max_payments_per_driver_per_day));
    setActive(d.settings.is_active);
  };
  const load = useCallback(() => {
    getOnlineBonus().then(fill).catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  if (!data) return <div style={{ padding: 24 }}><div className="skeleton" style={{ height: 320, borderRadius: 16 }} /></div>;
  const s = data.settings;
  const a = toNum(amount);
  const h = toNum(hours);
  const n = toNum(perDay);
  const changed = a !== s.amount || h !== s.period_hours || n !== s.max_payments_per_driver_per_day || active !== s.is_active;
  const valid = a >= 0 && h >= 1 && h <= 720 && Number.isInteger(h) && n >= 1 && n <= 24 && Number.isInteger(n) && (!active || a > 0);
  const costsMore = (active && !s.is_active) || (active && a > s.amount);
  const daysToEarn = h > 0 ? Math.ceil(h / 8) : 0;

  const save = async () => {
    if (costsMore && !window.confirm(`Drivers will be paid ${naira(a)} from the company wallet each time they reach ${h} hours online. Continue?`)) return;
    setBusy(true);
    try {
      const r = await saveOnlineBonus({ amount: a, period_hours: h, max_payments_per_driver_per_day: n, is_active: active });
      fill({ ...data, ...r });
      toast.success('Online-time bonus saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: 24 }}>
      {!canManage && <ReadOnlyNote />}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.1fr) minmax(280px, 1fr)', gap: 16, alignItems: 'start' }}>
        <Card title="The bonus" note="Paid into a driver's wallet each time their total online time reaches the hours below. The hours add up across days: 8 hours a day reaches 24 hours on the third day.">
          <Toggle checked={active} onChange={setActive} disabled={!canManage} label={active ? 'On: drivers are earning it' : 'Off: nothing is counted or paid'} />
          <div style={grid(160)}>
            <Field label="Pay each time">
              <NumInput value={amount} onChange={setAmount} prefix="₦" disabled={!canManage} />
            </Field>
            <Field label="Hours online needed">
              <NumInput value={hours} onChange={setHours} suffix="hours" disabled={!canManage} />
            </Field>
            <Field label="Most payments per driver a day" hint="A safety limit">
              <NumInput value={perDay} onChange={setPerDay} disabled={!canManage} />
            </Field>
          </div>
          {active && !(a > 0) && <Notice tone="danger">Set an amount above ₦0 before switching the bonus on.</Notice>}
          {Number.isFinite(a) && h > 0 && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 14 }}>A driver online 8 hours a day earns {naira(a)} about every {daysToEarn} day{daysToEarn === 1 ? '' : 's'}.</div>}
          {canManage && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button tone="light" disabled={!changed || busy} onClick={() => fill(data)}>
                Undo
              </Button>
              <Button tone="green" disabled={!changed || !valid || busy} onClick={save}>
                Save
              </Button>
            </div>
          )}
          {s.updated_at && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>Last changed {formatDateTime(s.updated_at)}</div>}
        </Card>
        <Card title="Where the money comes from">
          {data.company ? (
            <>
              <Stat label="Company wallet" value={data.company.balance === null ? '-' : naira(data.company.balance)} />
              <div style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: '6px 0 12px' }}>{data.company.email}</div>
              {s.is_active && data.company.balance !== null && data.company.balance < s.amount * Math.max(1, data.totals.close_to_payment) && (
                <Notice tone="warn">The company wallet may not cover the drivers about to be paid. A payment is held (the driver keeps their hours) until it's topped up.</Notice>
              )}
            </>
          ) : (
            <Notice tone="danger">No company wallet is set, so no bonus can be paid. Set it on the Wallets page.</Notice>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Stat label="Paid to drivers so far" value={naira(data.totals.total_paid)} />
            <Stat label="Payments" value={data.totals.payments_made.toLocaleString()} />
            <Stat label="Drivers counting time" value={data.totals.drivers.toLocaleString()} />
            <Stat label="Close to a payment" value={data.totals.close_to_payment.toLocaleString()} />
          </div>
        </Card>
      </div>

      <PageHeader title="Drivers' online time" count={list.count} noun="driver" />
      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Name, email or phone"
        onReset={list.reset}
        extras={[
          {
            label: 'Sort',
            value: list.filters.order,
            onChange: (v) => list.setFilter('order', v),
            options: [
              { label: 'Closest to a payment', value: 'accrued' },
              { label: 'Paid the most', value: 'paid' },
              { label: 'Online the most in total', value: 'lifetime' },
              { label: 'Seen most recently', value: 'recent' },
            ],
          },
        ]}
      />
      <DataTable columns={columns} rows={list.rows} rowKey={(r) => String(r.id)} loading={list.loading} error={list.error} emptyMessage="No driver has online time counted yet" page={list.page} totalPages={list.totalPages} count={list.count} onPageChange={list.setPage} />
    </div>
  );
}
