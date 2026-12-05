import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { getOverview, PERIODS, type Overview as OverviewData, type Period } from '../api/overview';
import { getMonitorRides, type MonitorRide } from '../api/monitor';
import { HeaderActions } from '../components/layout/HeaderSlot';
import Icon, { type IconName } from '../components/ui/Icon';
import {
  GroupedColumns,
  HalfRing,
  Legend,
  LineChart,
  MeterBar,
  PillColumns,
  SegmentedBar,
  SERIES,
  compact,
  naira,
  nairaCompact,
} from '../components/overview/Charts';
import { formatDateTime } from '../utils/format';
import { PERM, useCan } from '../hooks/useCan';

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function Card({ title, action, children, style }: { title?: ReactNode; action?: ReactNode; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, ...style }}>
      {(title || action) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {title && <h2 className="card-title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function Unavailable() {
  return <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 14 }}>Not available right now.</p>;
}

function MoneyHidden() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--color-text-secondary)', fontSize: 14, padding: '14px 16px', borderRadius: 14, background: 'var(--color-surface-2)' }}>
      <Icon name="roles" size={18} />
      Money figures are hidden for your role.
    </div>
  );
}

function StatTile({
  icon,
  value,
  label,
  note,
  highlight,
}: {
  icon: IconName;
  value: string;
  label: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div
      className="card"
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 26,
        minWidth: 0,
        background: highlight ? 'linear-gradient(180deg, #ECFBF3 0%, #FFFFFF 70%)' : undefined,
        borderColor: highlight ? '#9FE6C0' : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <span
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: highlight ? 'var(--color-primary)' : 'var(--color-surface-2)',
            color: highlight ? '#fff' : '#111',
            flexShrink: 0,
          }}
        >
          <Icon name={icon} size={22} />
        </span>
        <span style={{ fontSize: 'clamp(26px, 2.4vw, 38px)', fontWeight: 500, letterSpacing: '-0.5px', whiteSpace: 'nowrap' }}>{value}</span>
      </div>
      <div>
        <div style={{ fontSize: 18, fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 6, fontWeight: 300 }}>{note}</div>
      </div>
    </div>
  );
}

function Badge({ children, tone = 'green' }: { children: ReactNode; tone?: 'green' | 'amber' | 'red' | 'grey' }) {
  const tones = {
    green: { bg: 'var(--color-primary)', fg: '#fff' },
    amber: { bg: '#FDF1DC', fg: '#8A5A00' },
    red: { bg: '#FDE8E8', fg: '#B42318' },
    grey: { bg: 'var(--color-surface-2)', fg: 'var(--color-text-secondary)' },
  }[tone];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999, fontSize: 13, background: tones.bg, color: tones.fg, fontWeight: 500 }}>
      {children}
    </span>
  );
}

function Figure({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 500, marginTop: 4, whiteSpace: 'nowrap' }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

const RIDE_STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'grey' }> = {
  complete: { label: 'Completed', tone: 'grey' },
  active: { label: 'Searching', tone: 'amber' },
  matched: { label: 'In progress', tone: 'amber' },
  cancel: { label: 'Cancelled', tone: 'red' },
};

// ---------------------------------------------------------------------------
// Header controls: period picker + export
// ---------------------------------------------------------------------------

function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="pill-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        {PERIODS.find((p) => p.value === value)?.label}
        <span className="pill-icon">
          <Icon name="chevronDown" size={16} />
        </span>
      </button>
      {open && (
        <div
          role="listbox"
          className="card"
          style={{ position: 'absolute', right: 0, top: 50, zIndex: 20, padding: 6, minWidth: 170, boxShadow: '0 12px 30px rgba(0,0,0,0.10)' }}
        >
          {PERIODS.map((p) => (
            <button
              key={p.value}
              role="option"
              aria-selected={p.value === value}
              onClick={() => {
                onChange(p.value);
                setOpen(false);
              }}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                borderRadius: 10,
                border: 'none',
                font: 'inherit',
                fontSize: 14,
                cursor: 'pointer',
                background: p.value === value ? 'var(--color-primary-light)' : 'transparent',
                color: p.value === value ? 'var(--color-primary-dark)' : 'var(--color-text-primary)',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Every headline figure on the page, as a CSV for a spreadsheet. */
function exportCsv(data: OverviewData) {
  const rows: [string, string, string | number][] = [];
  const add = (section: string, obj: Record<string, unknown> | null | undefined, prefix = '') => {
    if (!obj) return;
    for (const [k, v] of Object.entries(obj)) {
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) add(section, v as Record<string, unknown>, `${prefix}${k}.`);
      else if (!Array.isArray(v)) rows.push([section, `${prefix}${k}`, v === null || v === undefined ? '' : (v as string | number)]);
    }
  };
  add('people', data.people);
  add('journeys', data.journeys);
  add('revenue', data.revenue);
  add('promotions', data.promotions);
  add('referrals', data.referrals);
  add('notifications', data.notifications);
  add('most_active_driver', data.most_active_driver);
  data.ride_mix?.forEach((r) => rows.push(['ride_mix', r.label, r.count]));
  data.cashflow?.forEach((c) => {
    rows.push(['cashflow', `${c.label}.money_in`, c.money_in]);
    rows.push(['cashflow', `${c.label}.money_out`, c.money_out]);
  });
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [['section', 'metric', 'value'], ...rows].map((r) => r.map(escape).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `sabi-overview-${data.period}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Overview() {
  const navigate = useNavigate();
  const can = useCan();
  const [period, setPeriod] = useState<Period>('this_month');
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rides, setRides] = useState<MonitorRide[] | null>(null);
  const [rideSearch, setRideSearch] = useState('');

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    getOverview(period)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e?.response?.status === 403 ? 'Your account does not have staff access.' : 'Could not load the overview. Check the connection and try again.'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [period]);

  useEffect(() => {
    if (!can(PERM.rides)) return;
    let live = true;
    const t = setTimeout(() => {
      getMonitorRides({ page_size: 6, search: rideSearch || undefined })
        .then((res) => live && setRides(res.data.results))
        .catch(() => live && setRides([]));
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [rideSearch, can]);

  const people = data?.people;
  const journeys = data?.journeys;
  const revenue = data?.revenue;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label.toLowerCase() ?? '';
  const inPeriod = period === 'all_time' ? 'all time' : periodLabel;
  const moneyHidden = !!data?.money_hidden;
  const showRides = can(PERM.rides);

  return (
    <div style={{ padding: '0 18px 24px' }}>
      <HeaderActions>
        <PeriodPicker value={period} onChange={setPeriod} />
        {can(PERM.export) && (
          <button className="pill-btn" onClick={() => data && exportCsv(data)} disabled={!data}>
            Export
            <span className="pill-icon">
              <Icon name="upload" size={16} />
            </span>
          </button>
        )}
      </HeaderActions>

      {error && (
        <div className="card" style={{ padding: 16, marginBottom: 16, borderColor: '#F8C9C9', background: '#FFF7F7', color: '#B42318' }}>
          {error}
        </div>
      )}

      <div style={{ opacity: loading && data ? 0.6 : 1, transition: 'opacity 0.2s' }}>
        {/* Row 1: four tiles + money in/out */}
        <div className="ov-row ov-row-1">
          <div className="ov-tiles">
            {loading && !data ? (
              [0, 1, 2, 3].map((i) => <div key={i} className="card skeleton" style={{ minHeight: 190 }} />)
            ) : (
              <>
                <StatTile
                  highlight
                  icon="users"
                  value={people ? people.total_users.toLocaleString() : '—'}
                  label="Total Users"
                  note={people ? `${people.new_users.toLocaleString()} joined ${inPeriod}` : 'Not available'}
                />
                <StatTile
                  icon="drivers"
                  value={people ? people.total_drivers.toLocaleString() : '—'}
                  label="Drivers"
                  note={people ? `${people.drivers_online.toLocaleString()} online now · ${people.dispatch_drivers.toLocaleString()} dispatch riders` : 'Not available'}
                />
                <StatTile
                  icon="rides"
                  value={journeys ? journeys.rides.total.toLocaleString() : '—'}
                  label="Rides"
                  note={journeys ? `${journeys.rides.completed.toLocaleString()} completed ${inPeriod}` : 'Not available'}
                />
                <StatTile
                  icon="wallet"
                  value={revenue ? nairaCompact(revenue.rides.gross_volume) : '—'}
                  label="Ride Revenue"
                  note={moneyHidden ? 'Hidden for your role' : revenue ? `Average fare ${naira(revenue.rides.average_fare)}` : 'Not available'}
                />
              </>
            )}
          </div>

          <Card title="Money In & Out">
            {moneyHidden ? <MoneyHidden /> : <>
            <div>
              <div style={{ fontSize: 'clamp(34px, 3vw, 46px)', fontWeight: 500, letterSpacing: '-1px' }}>
                {revenue ? naira(revenue.deposits.total_deposited) : '—'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                Deposited into wallets {inPeriod}
                {revenue && revenue.deposits.pending_count > 0 && ` · ${revenue.deposits.pending_count} deposits still pending`}
              </div>
            </div>
            <Legend items={[{ label: 'Deposits', color: SERIES[0] }, { label: 'Withdrawals', color: SERIES[1] }]} />
            {data?.cashflow ? (
              <GroupedColumns
                labels={data.cashflow.map((c) => c.label)}
                series={[
                  { name: 'Deposits', values: data.cashflow.map((c) => c.money_in) },
                  { name: 'Withdrawals', values: data.cashflow.map((c) => c.money_out) },
                ]}
                format={(n) => (n === 0 ? '₦0' : nairaCompact(n))}
              />
            ) : loading ? (
              <div className="skeleton" style={{ height: 230 }} />
            ) : (
              <Unavailable />
            )}
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Last 6 months, successful transactions only.</div>
            </>}
          </Card>
        </div>

        {/* Row 2: completion, wallets, ride mix */}
        <div className="ov-row ov-row-2">
          <Card title="Ride Completion">
            {journeys ? (
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 160px' }}>
                  <div style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>Rides completed {inPeriod}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                    <span style={{ fontSize: 44, fontWeight: 400 }}>{journeys.rides.completed.toLocaleString()}</span>
                    {journeys.completion_rate !== null && (
                      <Badge tone={journeys.completion_rate >= 70 ? 'green' : journeys.completion_rate >= 50 ? 'amber' : 'red'}>
                        {journeys.completion_rate >= 70 ? 'Healthy' : journeys.completion_rate >= 50 ? 'Watch' : 'Low'}
                      </Badge>
                    )}
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                    {journeys.rides.cancelled.toLocaleString()} cancelled · {(journeys.rides.active + journeys.rides.matched).toLocaleString()} open
                  </div>
                </div>
                <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <HalfRing value={journeys.completion_rate} label="Completion rate" />
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>of all rides requested</span>
                </div>
              </div>
            ) : loading ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : (
              <Unavailable />
            )}
            {journeys && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Chip icon="box" label={`${journeys.deliveries.total.toLocaleString()} deliveries`} />
                <Chip icon="star" label={`${journeys.deliveries.delivered.toLocaleString()} delivered`} />
                <Chip icon="bolt" label={`${journeys.deliveries.cancelled.toLocaleString()} cancelled`} />
              </div>
            )}
          </Card>

          <Card title="Money in Wallets">
            {revenue ? (
              <>
                <div>
                  <div style={{ fontSize: 'clamp(30px, 2.6vw, 42px)', fontWeight: 500, letterSpacing: '-0.5px' }}>{naira(revenue.wallets.total)}</div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 6 }}>
                    Held by customers right now · passengers {nairaCompact(revenue.wallets.passenger_total)}, drivers {nairaCompact(revenue.wallets.driver_total)}
                  </div>
                </div>
                <div style={{ marginTop: 'auto' }}>
                  <MeterBar value={revenue.wallets.funded_count} max={revenue.wallets.passenger_count + revenue.wallets.driver_count} />
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 8 }}>
                    {revenue.wallets.funded_count.toLocaleString()} of {(revenue.wallets.passenger_count + revenue.wallets.driver_count).toLocaleString()} wallets have money in them
                  </div>
                </div>
              </>
            ) : loading ? (
              <div className="skeleton" style={{ height: 150 }} />
            ) : moneyHidden ? (
              <MoneyHidden />
            ) : (
              <Unavailable />
            )}
          </Card>

          <Card title="Rides by Type">
            {data?.ride_mix && data.ride_mix.length > 0 ? (
              <PillColumns items={data.ride_mix.map((r) => ({ label: r.label, value: r.count }))} />
            ) : data?.ride_mix ? (
              <p style={{ margin: 0, color: 'var(--color-text-muted)' }}>No rides {inPeriod}.</p>
            ) : loading ? (
              <div className="skeleton" style={{ height: 190 }} />
            ) : (
              <Unavailable />
            )}
          </Card>
        </div>

        {/* Row 3: growth + recent rides */}
        <div className="ov-row ov-row-3" style={showRides ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <Card title="Growth" action={<span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>Last 12 months</span>}>
            <div className="ov-growth">
              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {data?.growth && <Legend items={data.growth.series.map((s, i) => ({ label: s.name, color: SERIES[i] }))} />}
                {data?.growth ? (
                  <LineChart labels={data.growth.labels} series={data.growth.series} />
                ) : loading ? (
                  <div className="skeleton" style={{ height: 230 }} />
                ) : (
                  <Unavailable />
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ background: 'var(--color-surface-2)', borderRadius: 18, padding: 18 }}>
                  <div style={{ fontSize: 15 }}>Drivers online</div>
                  {people && (
                    <>
                      <div style={{ height: 6, background: '#E3E5E9', borderRadius: 6, margin: '12px 0' }}>
                        <div style={{ width: `${people.total_drivers ? (people.drivers_online / people.total_drivers) * 100 : 0}%`, height: '100%', background: SERIES[1], borderRadius: 6 }} />
                      </div>
                      <div style={{ fontSize: 30 }}>{people.total_drivers ? Math.round((people.drivers_online / people.total_drivers) * 100) : 0}%</div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                        {people.drivers_online} of {people.total_drivers}
                      </div>
                    </>
                  )}
                </div>
                <div style={{ background: 'var(--color-primary)', color: '#fff', borderRadius: 18, padding: 18, flex: 1 }}>
                  <div style={{ fontSize: 15, opacity: 0.9 }}>New users</div>
                  <div style={{ fontSize: 34, marginTop: 10 }}>{people ? `+${compact(people.new_users)}` : '—'}</div>
                  <div style={{ fontSize: 12, opacity: 0.85 }}>{inPeriod}</div>
                </div>
              </div>
            </div>
          </Card>

          {showRides && <Card
            title="Recent Rides"
            action={
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 14px', borderRadius: 999, background: 'var(--color-surface-2)', color: 'var(--color-text-muted)', width: 'min(240px, 100%)' }}>
                <Icon name="search" size={16} />
                <input
                  value={rideSearch}
                  onChange={(e) => setRideSearch(e.target.value)}
                  placeholder="Search rides…"
                  style={{ border: 'none', background: 'transparent', outline: 'none', font: 'inherit', fontSize: 14, flex: 1, minWidth: 0 }}
                />
              </label>
            }
          >
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 6px', fontSize: 14 }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: 'var(--color-text-primary)' }}>
                    {['Passenger', 'Driver', 'Type', 'Status', 'Requested'].map((h) => (
                      <th key={h} style={{ fontWeight: 500, padding: '4px 12px' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rides === null &&
                    [0, 1, 2].map((i) => (
                      <tr key={i}>
                        <td colSpan={5}>
                          <div className="skeleton" style={{ height: 44 }} />
                        </td>
                      </tr>
                    ))}
                  {rides?.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: 16, color: 'var(--color-text-muted)' }}>
                        No rides found.
                      </td>
                    </tr>
                  )}
                  {rides?.map((r, i) => {
                    const st = RIDE_STATUS[r.status] ?? { label: r.status, tone: 'grey' as const };
                    const bg = i % 2 === 0 ? 'var(--color-surface-2)' : 'transparent';
                    const cell = { padding: '12px', background: bg, whiteSpace: 'nowrap' as const };
                    return (
                      <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/all-rides')}>
                        <td style={{ ...cell, borderRadius: '12px 0 0 12px' }}>{r.passenger?.full_name || '—'}</td>
                        <td style={{ ...cell, color: r.driver ? undefined : 'var(--color-text-muted)' }}>{r.driver?.full_name || 'Unassigned'}</td>
                        <td style={{ ...cell, textTransform: 'capitalize', color: 'var(--color-text-secondary)' }}>{r.service_type}</td>
                        <td style={cell}>
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </td>
                        <td style={{ ...cell, borderRadius: '0 12px 12px 0', color: 'var(--color-text-secondary)' }}>{formatDateTime(r.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>}
        </div>

        {/* Row 4: earnings and programmes */}
        <div className="ov-row ov-row-4">
          <Card title="Ride Payments">
            {revenue ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 14 }}>
                  <Figure label="Charged to passengers" value={nairaCompact(revenue.rides.net_payments)} sub={`${revenue.rides.total_rides.toLocaleString()} completed rides`} />
                  <Figure label="Discounts given" value={nairaCompact(revenue.rides.subsidies)} />
                  <Figure label="Service charges" value={nairaCompact(revenue.service_charges.total_fees)} sub={`${naira(revenue.service_charges.service_fee_per_ride)} per ride`} />
                </div>
                <SegmentedBar
                  parts={[
                    { label: 'Payment confirmed', value: revenue.rides.confirmed_payments, color: SERIES[1] },
                    { label: 'Not yet confirmed', value: revenue.rides.unconfirmed_payments, color: '#C9CDD3', textColor: '#111' },
                  ]}
                />
              </>
            ) : moneyHidden ? (
              <MoneyHidden />
            ) : (
              <Unavailable />
            )}
          </Card>

          <Card title="Driver Subscriptions">
            {revenue ? (
              <>
                <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                  <Figure label="Collected" value={nairaCompact(revenue.subscriptions.total_revenue)} sub={inPeriod} />
                  <Figure label="Active now" value={revenue.subscriptions.active_drivers.toLocaleString()} sub="subscribed drivers" />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {Object.entries(revenue.subscriptions.breakdown).map(([key, plan]) => (
                    <div key={key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '10px 12px', borderRadius: 12, background: 'var(--color-surface-2)' }}>
                      <span>{plan.plan_name}</span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {plan.subscription_count} · {nairaCompact(plan.revenue)}
                      </span>
                    </div>
                  ))}
                  {Object.keys(revenue.subscriptions.breakdown).length === 0 && <span style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>No subscriptions {inPeriod}.</span>}
                </div>
              </>
            ) : moneyHidden ? (
              <MoneyHidden />
            ) : (
              <Unavailable />
            )}
          </Card>

          <Card title="Programmes">
            <ProgrammeRow icon="tag" title="Promotions" value={data?.promotions ? `${data.promotions.redemptions.toLocaleString()} codes used` : '—'} sub={data?.promotions ? `${data.promotions.active_campaigns} active campaigns${data.promotions.discount_given !== null ? ` · ${nairaCompact(data.promotions.discount_given)} off` : ''}` : undefined} />
            <ProgrammeRow icon="referrals" title="Referrals" value={data?.referrals ? `${data.referrals.total.toLocaleString()} referred` : '—'} sub={data?.referrals ? `${data.referrals.signups} signed up · ${data.referrals.first_rides} took a first ride` : undefined} onClick={() => navigate('/referrals')} />
            <ProgrammeRow icon="bell" title="Notifications" value={data?.notifications ? `${data.notifications.sent.toLocaleString()} sent` : '—'} sub={inPeriod} />
          </Card>

          <Card title="Top Driver">
            {data?.most_active_driver ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--color-primary-light)', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 18, flexShrink: 0 }}>
                    {data.most_active_driver.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 17, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{data.most_active_driver.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                      {data.most_active_driver.state || 'No state'} · {data.most_active_driver.is_online ? 'Online' : 'Offline'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                  <Figure label="Rides done" value={data.most_active_driver.completed_rides.toLocaleString()} />
                  {data.most_active_driver.gross_earned !== null && <Figure label="Fares" value={nairaCompact(data.most_active_driver.gross_earned)} />}
                  <Figure label="Rating" value={data.most_active_driver.rating ? Number(data.most_active_driver.rating).toFixed(1) : '—'} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Most completed rides, all time.</div>
              </>
            ) : (
              <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 14 }}>{loading ? 'Loading…' : 'No completed rides yet.'}</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Chip({ icon, label }: { icon: IconName; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 999, border: '1px solid var(--color-border)', fontSize: 13 }}>
      <Icon name={icon} size={16} />
      {label}
    </span>
  );
}

function ProgrammeRow({ icon, title, value, sub, onClick }: { icon: IconName; title: string; value: string; sub?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 14, background: 'var(--color-surface-2)', cursor: onClick ? 'pointer' : undefined }}
    >
      <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={18} />
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{title}</div>
        <div style={{ fontSize: 16, fontWeight: 500 }}>{value}</div>
        {sub && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{sub}</div>}
      </div>
    </div>
  );
}
