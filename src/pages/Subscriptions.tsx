import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import { CONSTRAINT, PLAN_TYPE, createPlan, extendSubscription, getPlans, getSubscriptions, givePlan, naira, updatePlan, type Plan, type SubscriptionRow } from '../api/money';
import { getMonitorDrivers, type MonitorDriver } from '../api/monitor';
import { HeaderActions } from '../components/layout/HeaderSlot';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Button, Chip, Field, Modal, Tabs, inputStyle } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { PERM, useCan } from '../hooks/useCan';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { dash, formatDateTime } from '../utils/format';
import { textareaStyle } from './messages/shared';
import { Info } from './people/shared';

type Tab = 'drivers' | 'plans';

function SubscriptionModal({ sub, canManage, onClose, onChanged }: { sub: SubscriptionRow; canManage: boolean; onClose: () => void; onChanged: (s: SubscriptionRow) => void }) {
  const [days, setDays] = useState('1');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(days);
  const ok = n >= 1 && n <= 90 && Number.isInteger(n) && reason.trim().length >= 3;
  return (
    <Modal title={`${sub.driver.full_name}: ${sub.plan.name}`} onClose={onClose} width={520}>
      <Info label="Driver">{`${sub.driver.full_name} · ${dash(sub.driver.phone_number)}`}</Info>
      <Info label="Plan">{`${sub.plan.name} (${naira(sub.plan.price)})`}</Info>
      <Info label="Started">{formatDateTime(sub.start_date)}</Info>
      <Info label={sub.expired ? 'Ended' : 'Ends'}>{formatDateTime(sub.end_date)}</Info>
      {sub.grace && (
        <Info label="Can still go online?">
          <Chip tone={sub.grace.in_grace ? 'green' : 'grey'}>{sub.grace.in_grace ? 'Yes, in grace period' : 'No'}</Chip>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{sub.grace.reason}</div>
        </Info>
      )}
      {canManage && (
        <div style={{ marginTop: 18 }}>
          <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>Extend this plan</h3>
          <Field label="Days to add (1-90)" hint={sub.expired ? 'This plan has ended, so the days count from today.' : `Counted from the current end date.`}>
            <input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} style={inputStyle} />
          </Field>
          <Field label="Reason" hint="Saved in the activity log with your name. No money is charged.">
            <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} style={textareaStyle} maxLength={500} />
          </Field>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              tone="green"
              disabled={!ok || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const next = await extendSubscription(sub.id, n, reason.trim());
                  toast.success(`Extended to ${formatDateTime(next.end_date)}.`);
                  onChanged(next);
                  onClose();
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Extend by {n > 0 ? n : ''} day{n === 1 ? '' : 's'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function GiveModal({ plans, onClose, onDone }: { plans: Plan[]; onClose: () => void; onDone: () => void }) {
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<MonitorDriver[]>([]);
  const [driver, setDriver] = useState<MonitorDriver | null>(null);
  const [planId, setPlanId] = useState<number>(plans.find((p) => p.active)?.id ?? plans[0]?.id ?? 0);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (search.trim().length < 2) {
      setFound([]);
      return;
    }
    const id = setTimeout(() => {
      getMonitorDrivers({ search: search.trim(), driver_type: 1 })
        .then((r) => setFound(r.data.results.slice(0, 6)))
        .catch(() => setFound([]));
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const plan = plans.find((p) => p.id === planId);
  return (
    <Modal title="Give a driver a plan" onClose={onClose} width={520}>
      <p style={{ fontSize: 14, marginTop: 0, lineHeight: 1.5 }}>The plan starts now and lasts its usual length. Nothing is taken from the driver's wallet.</p>
      {driver ? (
        <Field label="Driver">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...inputStyle, height: 'auto', padding: '10px 14px' }}>
            <span>
              {driver.full_name} <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>{driver.phone_number}</span>
            </span>
            <button className="pill-btn" onClick={() => setDriver(null)}>
              Change
            </button>
          </div>
        </Field>
      ) : (
        <Field label="Find the driver" hint="Type a name, email or phone number.">
          <input value={search} onChange={(e) => setSearch(e.target.value)} style={inputStyle} autoFocus />
          {found.length > 0 && (
            <div style={{ border: '1px solid var(--color-border)', borderRadius: 12, marginTop: 6, overflow: 'hidden' }}>
              {found.map((d) => (
                <button
                  key={d.driver_id}
                  onClick={(e) => {
                    e.preventDefault();
                    setDriver(d);
                  }}
                  className="row-clickable"
                  style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface)', padding: '9px 12px', font: 'inherit', fontSize: 14, cursor: 'pointer' }}
                >
                  {d.full_name} <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>{d.phone_number} · {d.state ?? '-'}</span>
                </button>
              ))}
            </div>
          )}
        </Field>
      )}
      <Field label="Plan">
        <select value={planId} onChange={(e) => setPlanId(Number(e.target.value))} style={inputStyle}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.plan_name}: {p.days} day{p.days === 1 ? '' : 's'}, normally {naira(p.price)}
              {p.active ? '' : ' (switched off)'}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Reason" hint="Saved in the activity log with your name.">
        <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} style={textareaStyle} maxLength={500} />
      </Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button
          tone="green"
          disabled={!driver || !plan || reason.trim().length < 3 || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await givePlan(driver!.driver_id, planId, reason.trim());
              toast.success(`${driver!.full_name} now has the ${plan!.plan_name} plan.`);
              onDone();
              onClose();
            } catch (err) {
              toast.error(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          Give plan
        </Button>
      </div>
    </Modal>
  );
}

const EMPTY: Partial<Plan> = { plan_name: '', plan_type: 'daily', duration: 1, description: '', price: 0, active: true, constraint_type: 'any', grace_enabled: false, grace_min_rides: 0, grace_min_earnings: 0, grace_high_value_earnings: null, grace_max_days: null };

function PlanModal({ plan, onClose, onSaved }: { plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Partial<Plan>>(plan ?? EMPTY);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Plan>(k: K, v: Plan[K] | null) => setF((p) => ({ ...p, [k]: v }));
  const num = (v: string) => (v === '' ? 0 : Number(v));
  const row = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 } as const;
  return (
    <Modal title={plan ? `Edit ${plan.plan_name}` : 'New plan'} onClose={onClose} width={600}>
      <div style={row}>
        <Field label="Name">
          <input value={f.plan_name ?? ''} onChange={(e) => set('plan_name', e.target.value)} style={inputStyle} />
        </Field>
        <Field label="Price (₦)">
          <input inputMode="decimal" value={String(f.price ?? 0)} onChange={(e) => set('price', num(e.target.value))} style={inputStyle} />
        </Field>
      </div>
      <div style={row}>
        <Field label="Length">
          <select value={f.plan_type} onChange={(e) => set('plan_type', e.target.value as Plan['plan_type'])} style={inputStyle}>
            {Object.entries(PLAN_TYPE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
                {k === 'custom' ? ' (choose days)' : ''}
              </option>
            ))}
          </select>
        </Field>
        {f.plan_type === 'custom' ? (
          <Field label="Number of days">
            <input inputMode="numeric" value={String(f.duration ?? 1)} onChange={(e) => set('duration', num(e.target.value))} style={inputStyle} />
          </Field>
        ) : (
          <Field label="Who can buy it">
            <select value={f.constraint_type} onChange={(e) => set('constraint_type', e.target.value as Plan['constraint_type'])} style={inputStyle}>
              {Object.entries(CONSTRAINT).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      {f.plan_type === 'custom' && (
        <Field label="Who can buy it">
          <select value={f.constraint_type} onChange={(e) => set('constraint_type', e.target.value as Plan['constraint_type'])} style={inputStyle}>
            {Object.entries(CONSTRAINT).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Description (shown in the driver app)">
        <textarea rows={2} value={f.description ?? ''} onChange={(e) => set('description', e.target.value)} style={textareaStyle} />
      </Field>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginBottom: 12 }}>
        <input type="checkbox" checked={!!f.active} onChange={(e) => set('active', e.target.checked)} /> On sale in the driver app
      </label>

      <div style={{ background: 'var(--color-surface-2)', borderRadius: 14, padding: '12px 14px', marginBottom: 14 }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, fontWeight: 600 }}>
          <input type="checkbox" checked={!!f.grace_enabled} onChange={(e) => set('grace_enabled', e.target.checked)} /> Grace period
        </label>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '4px 0 10px', lineHeight: 1.5 }}>
          A driver who paid but hasn't earned from the plan yet keeps going online after it ends, until they reach both the rides and the earnings below, or the high-value amount on its own.
        </div>
        {f.grace_enabled && (
          <>
            <div style={row}>
              <Field label="Rides needed">
                <input inputMode="numeric" value={String(f.grace_min_rides ?? 0)} onChange={(e) => set('grace_min_rides', num(e.target.value))} style={inputStyle} />
              </Field>
              <Field label="And earnings of (₦)">
                <input inputMode="decimal" value={String(f.grace_min_earnings ?? 0)} onChange={(e) => set('grace_min_earnings', num(e.target.value))} style={inputStyle} />
              </Field>
            </div>
            <div style={row}>
              <Field label="Or earnings of (₦) on their own" hint="Leave empty for none.">
                <input inputMode="decimal" value={f.grace_high_value_earnings === null || f.grace_high_value_earnings === undefined ? '' : String(f.grace_high_value_earnings)} onChange={(e) => set('grace_high_value_earnings', e.target.value === '' ? null : Number(e.target.value))} style={inputStyle} />
              </Field>
              <Field label="Longest grace (days)" hint="Leave empty for no limit.">
                <input inputMode="numeric" value={f.grace_max_days === null || f.grace_max_days === undefined ? '' : String(f.grace_max_days)} onChange={(e) => set('grace_max_days', e.target.value === '' ? null : Number(e.target.value))} style={inputStyle} />
              </Field>
            </div>
          </>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button
          disabled={busy || !f.plan_name?.trim()}
          onClick={async () => {
            setBusy(true);
            try {
              const body = { ...f };
              delete body.subscribers;
              delete body.active_now;
              delete body.days;
              delete body.id;
              if (plan) await updatePlan(plan.id, body);
              else await createPlan(body);
              toast.success(plan ? 'Plan saved.' : 'Plan created.');
              onSaved();
              onClose();
            } catch (err) {
              toast.error(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          {plan ? 'Save' : 'Create plan'}
        </Button>
      </div>
    </Modal>
  );
}

function PlansTab({ plans, canManage, reload }: { plans: Plan[] | null; canManage: boolean; reload: () => void }) {
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  if (!plans) return <div className="skeleton" style={{ height: 200, borderRadius: 14 }} />;
  return (
    <>
      {canManage && (
        <HeaderActions>
          <button className="pill-btn dark" onClick={() => setEditing('new')}>
            New plan
          </button>
        </HeaderActions>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
        {plans.map((p) => (
          <div key={p.id} className="card" style={{ padding: '16px 20px', opacity: p.active ? 1 : 0.7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 600 }}>{p.plan_name}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  {p.days} day{p.days === 1 ? '' : 's'} · {CONSTRAINT[p.constraint_type] ?? p.constraint_type}
                </div>
              </div>
              <Chip tone={p.active ? 'green' : 'grey'}>{p.active ? 'On sale' : 'Switched off'}</Chip>
            </div>
            <div style={{ fontSize: 28, fontWeight: 600, margin: '8px 0 2px' }}>{naira(p.price)}</div>
            {p.description && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{p.description}</div>}
            <div style={{ fontSize: 13, marginTop: 8 }}>
              {p.active_now} driver{p.active_now === 1 ? '' : 's'} on it now · {p.subscribers} all time
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
              {p.grace_enabled
                ? `Grace: ${p.grace_min_rides} rides + ${naira(p.grace_min_earnings)}${p.grace_high_value_earnings ? `, or ${naira(p.grace_high_value_earnings)}` : ''}${p.grace_max_days ? ` (max ${p.grace_max_days} days)` : ''}`
                : 'No grace period'}
            </div>
            {canManage && (
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <Button small tone="light" onClick={() => setEditing(p)}>
                  Edit
                </Button>
                <Button
                  small
                  tone={p.active ? 'danger' : 'green'}
                  onClick={async () => {
                    if (p.active && !window.confirm(`Take ${p.plan_name} off sale? Drivers already on it keep it until it ends.`)) return;
                    try {
                      await updatePlan(p.id, { active: !p.active });
                      toast.success(p.active ? 'Plan switched off.' : 'Plan is on sale again.');
                      reload();
                    } catch (err) {
                      toast.error(errorMessage(err));
                    }
                  }}
                >
                  {p.active ? 'Switch off' : 'Switch on'}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
      <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 12 }}>Plans can be switched off but not deleted, so past subscriptions keep their history.</p>
      {editing && <PlanModal plan={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </>
  );
}

export default function Subscriptions() {
  const can = useCan();
  const canManage = can(PERM.financeManage);
  const [tab, setTab] = useState<Tab>('drivers');
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [open, setOpen] = useState<SubscriptionRow | null>(null);
  const [giving, setGiving] = useState(false);
  const fetcher = useCallback((p: Record<string, string | number>) => getSubscriptions(p), []);
  const list = useFilteredList<SubscriptionRow>(fetcher, { plan: 'all', state: 'all' });

  const loadPlans = useCallback(() => {
    getPlans().then((r) => setPlans(r.results)).catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(loadPlans, [loadPlans]);

  const columns: Column<SubscriptionRow>[] = [
    { key: 'driver', header: 'Driver', render: (s) => dash(s.driver.full_name) },
    { key: 'phone', header: 'Phone', render: (s) => dash(s.driver.phone_number) },
    { key: 'plan', header: 'Plan', render: (s) => s.plan.name },
    { key: 'start', header: 'Started', render: (s) => formatDateTime(s.start_date) },
    { key: 'end', header: 'Ends', render: (s) => formatDateTime(s.end_date) },
    {
      key: 'state',
      header: 'Status',
      render: (s) => (!s.expired ? <Chip tone="green">Active</Chip> : s.grace?.in_grace ? <Chip tone="amber">Ended, in grace</Chip> : <Chip>Ended</Chip>),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'drivers', label: "Drivers' plans" },
          { key: 'plans', label: 'Plans on sale', count: plans?.filter((p) => p.active).length },
        ]}
      />
      {tab === 'plans' ? (
        <PlansTab plans={plans} canManage={canManage} reload={loadPlans} />
      ) : (
        <>
          {canManage && plans && (
            <HeaderActions>
              <button className="pill-btn dark" onClick={() => setGiving(true)}>
                Give a plan
              </button>
            </HeaderActions>
          )}
          <PageHeader title="Subscriptions" count={list.count} noun="subscription" />
          <FilterBar
            search={list.filters.search}
            onSearchChange={(v) => list.setFilter('search', v)}
            searchPlaceholder="Driver name, email or phone"
            dateFrom={list.filters.dateFrom}
            onDateFromChange={(v) => list.setFilter('dateFrom', v)}
            dateTo={list.filters.dateTo}
            onDateToChange={(v) => list.setFilter('dateTo', v)}
            onReset={list.reset}
            extras={[
              { label: 'Plan', value: list.filters.plan, onChange: (v) => list.setFilter('plan', v), options: [{ label: 'All plans', value: 'all' }, ...(plans ?? []).map((p) => ({ label: p.plan_name, value: String(p.id) }))] },
              { label: 'Status', value: list.filters.state, onChange: (v) => list.setFilter('state', v), options: [{ label: 'Any', value: 'all' }, { label: 'Active', value: 'active' }, { label: 'Ended', value: 'expired' }] },
            ]}
          />
          <DataTable
            columns={columns}
            rows={list.rows}
            rowKey={(s) => String(s.id)}
            loading={list.loading}
            error={list.error}
            emptyMessage="No subscriptions match these filters"
            page={list.page}
            totalPages={list.totalPages}
            count={list.count}
            onPageChange={list.setPage}
            onRowClick={setOpen}
          />
        </>
      )}
      {open && <SubscriptionModal sub={open} canManage={canManage} onClose={() => setOpen(null)} onChanged={() => list.reload()} />}
      {giving && plans && (
        <GiveModal
          plans={plans}
          onClose={() => setGiving(false)}
          onDone={() => {
            list.reload();
            loadPlans();
          }}
        />
      )}
    </div>
  );
}
