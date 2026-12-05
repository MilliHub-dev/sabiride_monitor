import { useEffect, useState, type ReactNode } from 'react';
import { errorMessage } from '../api/access';
import { getRevenue, naira, type Revenue as RevenueData, type RevenuePeriod } from '../api/money';
import { Tabs } from '../components/ui/Kit';
import { toast } from '../store/useToastStore';

const PERIODS: { key: RevenuePeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'this_week', label: 'This week' },
  { key: 'this_month', label: 'This month' },
  { key: 'this_year', label: 'This year' },
  { key: 'all_time', label: 'All time' },
  { key: 'custom', label: 'Pick dates' },
];

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="card" style={{ padding: '18px 22px' }}>
      <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>{title}</h2>
      {note && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{note}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginTop: 12 }}>{children}</div>
    </section>
  );
}

function Fig({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ background: 'var(--color-surface-2)', borderRadius: 14, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{sub}</div>}
    </div>
  );
}

export default function Revenue() {
  const [period, setPeriod] = useState<RevenuePeriod>('this_month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (period === 'custom' && (!from || !to)) return;
    let cancelled = false;
    setLoading(true);
    getRevenue(period === 'custom' ? { period, date_from: from, date_to: to } : { period })
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && toast.error(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [period, from, to]);

  const m = data?.metrics;
  const n = (x: number) => x.toLocaleString();
  const dateStyle = { height: 38, padding: '0 10px', borderRadius: 10, border: '1px solid var(--color-border)', background: 'var(--color-surface)', font: 'inherit', fontSize: 14 } as const;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Tabs<RevenuePeriod> value={period} onChange={setPeriod} tabs={PERIODS} />
        {period === 'custom' && (
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, fontSize: 14 }}>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={dateStyle} aria-label="From" />
            to
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={dateStyle} aria-label="To" />
          </span>
        )}
      </div>
      {period === 'custom' && (!from || !to) ? (
        <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>Pick a start and end date.</div>
      ) : !m ? (
        <div className="skeleton" style={{ height: 400, borderRadius: 16 }} />
      ) : (
        <div style={{ display: 'grid', gap: 14, opacity: loading ? 0.55 : 1, transition: 'opacity .2s' }}>
          <div style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>Showing: {data?.period_label}</div>
          <Section title="Completed rides" note="Fares, what customers paid, and the discounts Sabi Ride covered.">
            <Fig label="Rides completed" value={n(m.rides.total_rides)} />
            <Fig label="Total fares" value={naira(m.rides.gross_volume)} sub={`Average ${naira(m.rides.average_fare)}`} />
            <Fig label="Paid by customers" value={naira(m.rides.net_payments)} />
            <Fig label="Discounts covered" value={naira(m.rides.subsidies)} />
            <Fig label="Payment confirmed" value={naira(m.rides.confirmed_payments)} />
            <Fig label="Not yet confirmed" value={naira(m.rides.unconfirmed_payments)} />
          </Section>
          <Section title="Sabi Ride's charges">
            <Fig label="Total" value={naira(m.service_charges.combined_total)} />
            <Fig label="Service fees on rides" value={naira(m.service_charges.total_fees)} sub={`${naira(m.service_charges.service_fee_per_ride)} per ride`} />
            <Fig label="Wallet transaction fees" value={naira(m.service_charges.wallet_transaction_fees)} />
          </Section>
          <Section title="Driver subscriptions">
            <Fig label="Collected" value={naira(m.subscriptions.total_revenue)} />
            <Fig label="Drivers subscribed" value={n(m.subscriptions.total_drivers)} sub={`${n(m.subscriptions.active_drivers)} active now`} />
            {Object.entries(m.subscriptions.breakdown).map(([k, p]) => (
              <Fig key={k} label={p.plan_name} value={naira(p.revenue)} sub={`${n(p.subscription_count)} bought · ${n(p.active_count)} active`} />
            ))}
          </Section>
          <Section title="Wallet top-ups">
            <Fig label="Deposited" value={naira(m.deposits.total_deposited)} sub={`${n(m.deposits.deposit_count)} deposits by ${n(m.deposits.depositor_count)} people`} />
            <Fig label="Still pending" value={naira(m.deposits.pending_total)} sub={`${n(m.deposits.pending_count)} deposits`} />
          </Section>
          <Section title="Money held in wallets" note="Right now, whatever period is chosen.">
            <Fig label="All wallets" value={naira(m.wallets.total)} sub={`${n(m.wallets.funded_count)} wallets have money`} />
            <Fig label="Passengers" value={naira(m.wallets.passenger_total)} sub={`${n(m.wallets.passenger_count)} wallets`} />
            <Fig label="Drivers" value={naira(m.wallets.driver_total)} sub={`${n(m.wallets.driver_count)} wallets`} />
          </Section>
        </div>
      )}
    </div>
  );
}
