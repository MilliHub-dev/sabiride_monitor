import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import {
  CITY, OUTCOME, fillAccounts, getLatency, getSimRide, getSimRides, getTrafficStatus, queueRides, saveTrafficSettings, startTraffic, stopTraffic, wipeTestData,
  type City, type Latency, type Period, type SettingsInput, type SimRide, type TrafficSettings, type TrafficStatus,
} from '../api/testTraffic';
import DataTable, { type Column } from '../components/ui/DataTable';
import { Button, Chip, Field, Modal, Tabs, inputStyle } from '../components/ui/Kit';
import { toast } from '../store/useToastStore';
import { formatDateTime, formatNaira } from '../utils/format';
import { Card, NumInput, Notice, grid, toNum } from './pricing/shared';

type Tab = 'latency' | 'rides' | 'settings' | 'accounts';
const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
];

const ms = (v: number | null | undefined) => (v === null || v === undefined ? '-' : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v} ms`);
/** Slow is relative: anything the user waits on over 1.5 s is worth a look. */
const slow = (v: number | null) => (v ?? 0) >= 1500;

function Progress({ label, done, target }: { label: string; done: number; target: number }) {
  const pct = target ? Math.min(100, Math.round((100 * done) / target)) : 0;
  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 600, margin: '4px 0 8px' }}>
        {done.toLocaleString()} <span style={{ fontSize: 14, fontWeight: 400, color: 'var(--color-text-muted)' }}>of {target.toLocaleString()} test rides</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: 'var(--color-surface-2)' }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: ${pct}%`}>
        <div style={{ width: `${pct}%`, height: 6, borderRadius: 3, background: 'var(--color-primary)' }} />
      </div>
    </div>
  );
}

/** One test ride, step by step. Refreshes every two seconds while it runs. */
function RideView({ id, onClose }: { id: string; onClose: () => void }) {
  const [ride, setRide] = useState<SimRide | null>(null);
  useEffect(() => {
    let stop = false;
    let timer = 0;
    const load = async () => {
      try {
        const r = await getSimRide(id);
        if (stop) return;
        setRide(r);
        if (r.outcome === 'running' || r.outcome === 'queued') timer = window.setTimeout(load, 2000);
      } catch (err) {
        toast.error(errorMessage(err));
      }
    };
    load();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [id]);

  const live = ride && (ride.outcome === 'running' || ride.outcome === 'queued');
  const longest = Math.max(1, ...(ride?.steps ?? []).map((s) => s.ms));
  return (
    <Modal title="Test ride" onClose={onClose} width={640}>
      {!ride ? (
        <div style={{ color: 'var(--color-text-muted)' }}>Loading…</div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
            <Chip tone={OUTCOME[ride.outcome].tone}>{OUTCOME[ride.outcome].label}</Chip>
            <Chip>{CITY[ride.city]}</Chip>
            {ride.payment && <Chip>{ride.payment === 'wallet' ? 'Wallet' : 'Cash'}</Chip>}
            {ride.fare && <strong>{formatNaira(Number(ride.fare))}</strong>}
            {ride.total_ms !== null && <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>Total {ms(ride.total_ms)}</span>}
          </div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: 12 }}>
            {ride.pickup || 'Pickup'} → {ride.destination || 'destination'}
            <br />
            Passenger: {ride.passenger?.name ?? '-'} · Driver: {ride.driver?.name ?? (ride.planned === 'no_driver' ? 'none (no-driver test)' : '-')}
            {ride.ride_id && (
              <>
                <br />
                Ride record: <code>{ride.ride_id}</code>
              </>
            )}
          </div>
          {ride.error && <Notice tone="danger">{ride.error}</Notice>}
          {ride.outcome === 'queued' && <Notice>Waiting for the simulator to pick it up (usually within 5 seconds).</Notice>}
          <ol style={{ listStyle: 'none', padding: 0, margin: 0, maxHeight: '50vh', overflowY: 'auto' }} aria-live="polite">
            {(ride.steps ?? []).map((s, i) => (
              <li key={i} style={{ display: 'grid', gridTemplateColumns: '18px 1fr 120px 70px', gap: 10, alignItems: 'center', padding: '5px 0', borderBottom: '1px solid var(--color-border)', fontSize: 13 }}>
                <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: s.ok ? 'var(--color-primary)' : '#D92D20' }} />
                <span>
                  {s.label ?? s.name}
                  {!s.ok && <span style={{ color: '#B42318' }}> · failed{s.note ? `: ${s.note}` : ''}</span>}
                </span>
                <span style={{ height: 6, borderRadius: 3, background: 'var(--color-surface-2)' }}>
                  <span style={{ display: 'block', height: 6, borderRadius: 3, width: `${Math.max(3, (100 * s.ms) / longest)}%`, background: slow(s.ms) ? '#B54708' : 'var(--color-text-muted)' }} />
                </span>
                <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: slow(s.ms) ? '#B54708' : 'inherit' }}>{ms(s.ms)}</span>
              </li>
            ))}
          </ol>
          {live && <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 10 }}>Running… a full ride takes one to three minutes.</div>}
        </>
      )}
    </Modal>
  );
}

function LatencyTab() {
  const [period, setPeriod] = useState<Period>('today');
  const [city, setCity] = useState<City | ''>('');
  const [data, setData] = useState<Latency | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setError(null);
    getLatency(period, city)
      .then(setData)
      .catch((err) => setError(errorMessage(err)));
  }, [period, city]);

  const s = data?.summary;
  const outcomes = s?.outcomes ?? {};
  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {PERIODS.map((p) => (
          <button key={p.key} className={`pill-btn${period === p.key ? ' active' : ''}`} aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}>
            {p.label}
          </button>
        ))}
        <select aria-label="City" value={city} onChange={(e) => setCity(e.target.value as City | '')} style={{ ...inputStyle, width: 150, height: 34 }}>
          <option value="">Both cities</option>
          <option value="abuja">Abuja</option>
          <option value="uyo">Uyo</option>
        </select>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      {s && (
        <div style={{ ...grid(160), rowGap: 12, marginBottom: 14 }}>
          {[
            ['Completed', outcomes.completed ?? 0],
            ['Passenger declined', outcomes.cancelled ?? 0],
            ['No driver', outcomes.no_driver ?? 0],
            ['Failed', outcomes.failed ?? 0],
            ['Worked as expected', s.success_rate === null ? '-' : `${s.success_rate}%`],
            ['Test money (wallet)', formatNaira(Number(s.money.wallet?.amount ?? 0))],
            ['Test money (cash)', formatNaira(Number(s.money.cash?.amount ?? 0))],
            ['Daily fees paid', `${formatNaira(Number(s.daily_fees?.amount ?? 0))} · ${s.daily_fees?.count ?? 0} drivers`],
          ].map(([label, value]) => (
            <div key={label as string} className="card" style={{ padding: 14 }}>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{label}</div>
              <div style={{ fontSize: 20, fontWeight: 600, marginTop: 2 }}>{value}</div>
            </div>
          ))}
        </div>
      )}
      <Card title="Time per step" note="How long each step of a ride took through the real app path (login, websocket and REST). p50 is a typical ride; p95 is the slow end: only 1 in 20 was slower.">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--color-text-muted)' }}>
              {['Step', 'Times', 'Failed', 'Typical (p50)', 'Slow end (p95)', 'Slowest'].map((h, i) => (
                <th key={h} style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)', fontWeight: 500, textAlign: i ? 'right' : 'left' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data?.steps ?? []).map((r) => (
              <tr key={r.step}>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)' }}>{r.label}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)', textAlign: 'right' }}>{r.count}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)', textAlign: 'right', color: r.failed ? '#B42318' : 'inherit' }}>{r.failed}</td>
                {[r.p50_ms, r.p95_ms, r.max_ms].map((v, i) => (
                  <td key={i} style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: slow(v) ? '#B54708' : 'inherit', fontWeight: slow(v) ? 600 : 400 }}>
                    {ms(v)}
                  </td>
                ))}
              </tr>
            ))}
            {data && !data.steps.length && (
              <tr>
                <td colSpan={6} style={{ padding: 16, color: 'var(--color-text-muted)' }}>
                  No finished test rides in this period yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
          Amber marks 1.5 seconds or more. "Request reaches driver" includes the matching engine's search time, so it is naturally the longest.
        </div>
      </Card>
    </>
  );
}

function RidesTab({ onOpen, refreshKey }: { onOpen: (id: string) => void; refreshKey: number }) {
  const [page, setPage] = useState(1);
  const [outcome, setOutcome] = useState('all');
  const [city, setCity] = useState('all');
  const [data, setData] = useState<{ rows: SimRide[]; count: number; pages: number }>({ rows: [], count: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setLoading(true);
    getSimRides({ page, outcome, city })
      .then((r) => setData({ rows: r.results, count: r.count, pages: r.total_pages }))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [page, outcome, city, refreshKey]);

  const columns: Column<SimRide>[] = [
    { key: 'when', header: 'Started', render: (r) => formatDateTime(r.started_at) },
    { key: 'city', header: 'City', render: (r) => CITY[r.city] },
    { key: 'trip', header: 'Trip', render: (r) => (r.pickup ? `${r.pickup} → ${r.destination}` : '-') },
    { key: 'people', header: 'Passenger / driver', render: (r) => `${r.passenger?.name ?? '-'} / ${r.driver?.name ?? '-'}` },
    { key: 'outcome', header: 'Result', render: (r) => <Chip tone={OUTCOME[r.outcome].tone}>{OUTCOME[r.outcome].label}</Chip> },
    { key: 'pay', header: 'Paid', render: (r) => (r.fare ? `${formatNaira(Number(r.fare))} · ${r.payment === 'wallet' ? 'wallet' : 'cash'}` : '-') },
    { key: 'time', header: 'Total time', render: (r) => ms(r.total_ms) },
    { key: 'by', header: 'Started by', render: (r) => ({ schedule: 'Schedule', manual: 'Admin', agent: 'AI agent' })[r.trigger] },
  ];
  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <select aria-label="Result" value={outcome} onChange={(e) => (setOutcome(e.target.value), setPage(1))} style={{ ...inputStyle, width: 190, height: 34 }}>
          <option value="all">All results</option>
          {Object.entries(OUTCOME).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select aria-label="City" value={city} onChange={(e) => (setCity(e.target.value), setPage(1))} style={{ ...inputStyle, width: 150, height: 34 }}>
          <option value="all">Both cities</option>
          <option value="abuja">Abuja</option>
          <option value="uyo">Uyo</option>
        </select>
      </div>
      <DataTable columns={columns} rows={data.rows} rowKey={(r) => r.id} loading={loading} error={error} emptyMessage="No test rides yet." page={page} totalPages={data.pages} count={data.count} onPageChange={setPage} onRowClick={(r) => onOpen(r.id)} />
    </>
  );
}

const FIELDS: { key: keyof SettingsInput; label: string; suffix?: string; hint?: string }[][] = [
  [
    { key: 'rides_per_day', label: 'Rides per day' },
    { key: 'rides_per_week', label: 'Rides per week', hint: 'Days are cut back so the week is not overshot.' },
    { key: 'rides_per_month', label: 'Rides per month' },
  ],
  [
    { key: 'start_hour', label: 'Start at (hour)', suffix: ':00', hint: '0 to 23, Lagos time.' },
    { key: 'end_hour', label: 'Stop at (hour)', suffix: ':00', hint: 'Rides are spread evenly in between.' },
    { key: 'max_parallel', label: 'Rides at the same time', hint: '1 to 10.' },
  ],
  [
    { key: 'abuja_percent', label: 'Rides in Abuja', suffix: '%', hint: 'The rest are in Uyo.' },
    { key: 'female_percent', label: 'Women among new test accounts', suffix: '%', hint: 'Names always match the gender.' },
    { key: 'wallet_percent', label: 'Paid from wallet', suffix: '%', hint: 'The rest pay cash.' },
  ],
  [
    { key: 'cancel_percent', label: 'Passenger declines the driver', suffix: '%' },
    { key: 'no_driver_percent', label: 'No driver answers', suffix: '%' },
  ],
  [
    { key: 'drivers_per_city', label: 'Test drivers per city' },
    { key: 'passengers_per_city', label: 'Test passengers per city' },
  ],
];

function SettingsTab({ settings, onSaved }: { settings: TrafficSettings; onSaved: () => void }) {
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.flat().map((f) => [f.key, String(settings[f.key])])));
  const [saving, setSaving] = useState(false);
  const changed = FIELDS.flat().filter((f) => toNum(form[f.key]) !== settings[f.key]);
  const save = async () => {
    const body: SettingsInput = {};
    for (const f of changed) {
      const n = toNum(form[f.key]);
      if (n === null) return toast.error(`${f.label}: enter a number.`);
      body[f.key] = n;
    }
    setSaving(true);
    try {
      await saveTrafficSettings(body);
      toast.success('Saved. The simulator uses the new settings within a few seconds.');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const titles = ['Test targets', 'When and how fast', 'City, people and payment', 'What goes wrong (on purpose)', 'Test account pool'];
  return (
    <>
      {FIELDS.map((row, i) => (
        <Card key={i} title={titles[i]}>
          <div style={grid(200)}>
            {row.map((f) => (
              <Field key={f.key} label={f.label} hint={f.hint}>
                <NumInput ariaLabel={f.label} value={form[f.key]} suffix={f.suffix} onChange={(v) => setForm({ ...form, [f.key]: v })} />
              </Field>
            ))}
          </div>
        </Card>
      ))}
      <div style={{ display: 'flex', gap: 10 }}>
        <Button tone="green" disabled={!changed.length || saving} onClick={save}>
          {saving ? 'Saving…' : 'Save settings'}
        </Button>
        {changed.length > 0 && <span style={{ alignSelf: 'center', fontSize: 13, color: 'var(--color-text-muted)' }}>{changed.length} unsaved change(s)</span>}
      </div>
    </>
  );
}

function AccountsTab({ status, onChange }: { status: TrafficStatus; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const fill = async () => {
    setBusy(true);
    try {
      const r = await fillAccounts();
      toast.success(r.made.driver + r.made.passenger ? `Made ${r.made.driver} test driver(s) and ${r.made.passenger} test passenger(s).` : 'The pools are already full.');
      onChange();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const wipe = async () => {
    setBusy(true);
    try {
      const r = await wipeTestData();
      toast.success(`Deleted ${r.accounts} test account(s) and ${r.test_rides} test ride(s). Test traffic is stopped.`);
      setTyped('');
      onChange();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Card title="Test accounts" note="Realistic Nigerian names that match each person's gender, ordinary-looking emails (Gmail, Yahoo…) and phone numbers ending in 990. The server knows they are test accounts and never sends them SMS, push or email.">
        <div style={grid(220)}>
          {(Object.keys(status.accounts) as City[]).map((c) => {
            const a = status.accounts[c];
            return (
              <div key={c} className="card" style={{ padding: 14 }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{CITY[c]}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
                  {a.driver} drivers · {a.passenger} passengers
                  <br />
                  {a.women} women · {a.men} men
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 12 }}>
          <Button tone="light" disabled={busy} onClick={fill}>
            Top up the pools now
          </Button>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)', marginLeft: 10 }}>The simulator also does this by itself when it needs more people.</span>
        </div>
      </Card>
      <Card title="Wipe all test data">
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 0, lineHeight: 1.6 }}>
          Deletes every test account and everything they made: rides, orders, wallets, test money and the test ride log. Real accounts are never touched. This can't be undone.
        </p>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input aria-label="Type WIPE to confirm" placeholder="Type WIPE to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} style={{ ...inputStyle, width: 220 }} />
          <Button tone="danger" disabled={busy || typed !== 'WIPE' || status.in_progress > 0} onClick={wipe}>
            Wipe test data
          </Button>
        </div>
        {status.in_progress > 0 && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 6 }}>Wait for the {status.in_progress} running test ride(s) to finish first.</div>}
      </Card>
    </>
  );
}

/** Test drivers and passengers riding in Abuja and Uyo, to test the app path and its speed. */
export default function TestTraffic() {
  const [status, setStatus] = useState<TrafficStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('latency');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [city, setCity] = useState<City | ''>('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      setStatus(await getTrafficStatus());
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);
  useEffect(() => {
    load();
    const id = window.setInterval(load, 10000);
    return () => window.clearInterval(id);
  }, [load]);

  if (error && !status) return <div style={{ padding: '0 18px' }}><Notice tone="danger">{error}</Notice></div>;
  if (!status) return null;

  const flip = async () => {
    setBusy(true);
    try {
      if (status.running) await stopTraffic();
      else await startTraffic();
      toast.success(status.running ? 'Stopped. Rides already running will finish.' : 'Started. Rides follow the targets during active hours.');
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const runOne = async () => {
    setBusy(true);
    try {
      const r = await queueRides({ count: 1, ...(city ? { city } : {}) });
      if (!r.worker_alive) toast.error("Queued, but the background worker hasn't checked in lately, so it may wait.");
      setOpen(r.rides[0].id);
      setRefreshKey((k) => k + 1);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: '0 18px 24px' }}>
      <Notice tone="warn">Everything on this page is test data: test accounts, test rides and test money. Test people look real, but no one is charged, paid or messaged, and Wipe removes all of it.</Notice>

      <div className="card" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
        <Chip tone={status.running ? 'green' : 'grey'}>{status.running ? 'Running' : 'Stopped'}</Chip>
        <span style={{ fontSize: 13, color: status.worker_alive || !status.heartbeat_at ? 'var(--color-text-secondary)' : '#B42318' }}>
          {status.worker_alive
            ? `Background worker checked in ${formatDateTime(status.heartbeat_at)}`
            : status.heartbeat_at
              ? `The background worker (Celery) last checked in ${formatDateTime(status.heartbeat_at)}. Is it running?`
              : 'Waiting for the background worker (Celery worker and beat) to check in.'}
        </span>
        <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          {status.in_progress} running · {status.queued} waiting
        </span>
        <span style={{ flex: 1 }} />
        <select aria-label="City for the test ride" value={city} onChange={(e) => setCity(e.target.value as City | '')} style={{ ...inputStyle, width: 140, height: 36 }}>
          <option value="">Any city</option>
          <option value="abuja">Abuja</option>
          <option value="uyo">Uyo</option>
        </select>
        <Button tone="light" disabled={busy} onClick={runOne}>
          Run 1 test ride now
        </Button>
        <Button tone={status.running ? 'danger' : 'green'} disabled={busy} onClick={flip}>
          {status.running ? 'Stop test traffic' : 'Start test traffic'}
        </Button>
      </div>
      {status.last_error && <Notice tone="danger">{status.last_error}</Notice>}

      <div style={{ ...grid(220), rowGap: 12, marginBottom: 14 }}>
        <Progress label="Today" done={status.progress.today.done} target={status.progress.today.target} />
        <Progress label="This week" done={status.progress.week.done} target={status.progress.week.target} />
        <Progress label="This month" done={status.progress.month.done} target={status.progress.month.target} />
      </div>
      {status.today_target_now < status.settings.rides_per_day && (
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '-6px 0 12px' }}>
          Today aims for {status.today_target_now} rides so the week or month target isn't overshot.
        </div>
      )}

      <Tabs<Tab>
        tabs={[
          { key: 'latency', label: 'Speed & results' },
          { key: 'rides', label: 'Test rides' },
          { key: 'settings', label: 'Targets & settings' },
          { key: 'accounts', label: 'Test accounts' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div style={{ marginTop: 14 }}>
        {tab === 'latency' && <LatencyTab />}
        {tab === 'rides' && <RidesTab onOpen={setOpen} refreshKey={refreshKey} />}
        {tab === 'settings' && <SettingsTab key={status.settings.updated_at ?? ''} settings={status.settings} onSaved={load} />}
        {tab === 'accounts' && <AccountsTab status={status} onChange={() => (load(), setRefreshKey((k) => k + 1))} />}
      </div>
      {open && <RideView id={open} onClose={() => (setOpen(null), setRefreshKey((k) => k + 1))} />}
    </div>
  );
}
