import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import { getAdjustments, getMoneySummary, getWallets, naira, setCompanyWallet, type Adjustment, type AdjustmentStatus, type MoneySummary, type WalletRow } from '../api/money';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Button, Chip, Field, Modal, Tabs, inputStyle } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { dash } from '../utils/format';
import WalletDetails, { AdjustmentLine, HOLDER_LABEL } from './money/WalletDetails';

type Tab = 'wallets' | 'changes';

const columns: Column<WalletRow>[] = [
  { key: 'name', header: 'Name', render: (w) => dash(w.user.full_name) },
  { key: 'email', header: 'Email', render: (w) => dash(w.user.email) },
  { key: 'phone', header: 'Phone', render: (w) => dash(w.user.phone_number) },
  {
    key: 'holder',
    header: 'Holder',
    render: (w) => (
      <span style={{ display: 'inline-flex', gap: 4 }}>
        {w.holder.map((h) => (
          <Chip key={h}>{HOLDER_LABEL[h]}</Chip>
        ))}
      </span>
    ),
  },
  { key: 'state', header: 'State', render: (w) => dash(w.user.state) },
  {
    key: 'balance',
    header: 'Balance',
    render: (w) => <strong style={{ fontWeight: 600, color: w.balance < 0 ? '#B42318' : undefined }}>{naira(w.balance)}</strong>,
  },
];

function Tile({ label, value, sub, onClick, active, warn }: { label: string; value: string; sub?: string; onClick?: () => void; active?: boolean; warn?: boolean }) {
  return (
    <button
      className="card"
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={active}
      style={{ textAlign: 'left', padding: '14px 18px', cursor: onClick ? 'pointer' : 'default', font: 'inherit', color: 'inherit', border: active ? '1px solid var(--color-primary)' : undefined }}
    >
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 600, color: warn ? '#B42318' : undefined }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{sub}</div>}
    </button>
  );
}

function CompanyModal({ current, onClose, onDone }: { current: string | null; onClose: () => void; onDone: () => void }) {
  const [email, setEmail] = useState(current ?? '');
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Change the company wallet" onClose={onClose} width={460}>
      <p style={{ fontSize: 14, lineHeight: 1.5, marginTop: 0 }}>
        Discounts given to passengers and online-time bonuses for drivers are paid from this wallet, and subscription fees go into it. It must belong to a team account.
      </p>
      <Field label="Team account email">
        <input value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} type="email" autoFocus />
      </Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button
          disabled={busy || !email.includes('@') || email === current}
          onClick={async () => {
            if (!window.confirm(`From now on, discounts and bonuses will be paid from ${email}'s wallet. Continue?`)) return;
            setBusy(true);
            try {
              await setCompanyWallet(email.trim());
              toast.success('Company wallet changed.');
              onDone();
              onClose();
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
    </Modal>
  );
}

function BalanceChanges({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState<AdjustmentStatus | 'all'>('pending');
  const [rows, setRows] = useState<Adjustment[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const load = useCallback(() => {
    getAdjustments({ status, page: 1 })
      .then((r) => {
        setRows(r.data.results);
        setCounts(r.data.counts);
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, [status]);
  useEffect(load, [load]);
  return (
    <div className="card" style={{ padding: '16px 20px' }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {(
          [
            ['pending', 'Waiting for approval'],
            ['applied', 'Applied'],
            ['rejected', 'Rejected'],
            ['all', 'All'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} className={`pill-btn${status === k ? ' dark' : ''}`} onClick={() => setStatus(k)}>
            {label}
            {k !== 'all' && counts[k] !== undefined ? ` ${counts[k]}` : ''}
          </button>
        ))}
      </div>
      {!rows ? (
        <div className="skeleton" style={{ height: 120, borderRadius: 12 }} />
      ) : rows.length === 0 ? (
        <div style={{ color: 'var(--color-text-muted)', fontSize: 14, padding: '12px 0' }}>{status === 'pending' ? 'Nothing waiting for approval.' : 'No balance changes here.'}</div>
      ) : (
        rows.map((a) => (
          <div key={a.id}>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 8 }}>
              {a.user.full_name} · {a.user.email}
            </div>
            <AdjustmentLine
              a={a}
              onDecided={() => {
                load();
                onChanged();
              }}
            />
          </div>
        ))
      )}
    </div>
  );
}

export default function Wallets() {
  const [tab, setTab] = useState<Tab>('wallets');
  const [summary, setSummary] = useState<MoneySummary | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [changingCompany, setChangingCompany] = useState(false);
  const fetcher = useCallback((params: Record<string, string | number>) => getWallets(params), []);
  const list = useFilteredList<WalletRow>(fetcher, { holder: 'all', balance: 'all' });

  const loadSummary = useCallback(() => {
    getMoneySummary().then(setSummary).catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(loadSummary, [loadSummary]);
  const refresh = () => {
    loadSummary();
    list.reload();
  };
  const band = (b: string) => list.setFilter('balance', list.filters.balance === b ? 'all' : b);

  return (
    <div style={{ padding: 24 }}>
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 16 }}>
          <Tile label="Held in all wallets" value={naira(summary.wallets.total)} sub={`${summary.wallets.funded.toLocaleString()} of ${summary.wallets.count.toLocaleString()} wallets have money`} onClick={() => band('funded')} active={list.filters.balance === 'funded'} />
          <Tile label="Drivers hold" value={naira(summary.wallets.drivers)} sub={`Passengers hold ${naira(summary.wallets.passengers)}`} />
          <Tile label="Owing" value={naira(summary.wallets.owing_total)} sub={`${summary.wallets.owing_count} wallet${summary.wallets.owing_count === 1 ? '' : 's'} below zero`} warn={summary.wallets.owing_count > 0} onClick={() => band('owing')} active={list.filters.balance === 'owing'} />
          <Tile
            label="Withdrawals waiting"
            value={String(summary.withdrawals.pending)}
            sub={summary.withdrawals.stuck ? `${summary.withdrawals.stuck} waiting over an hour` : `${naira(summary.withdrawals.pending_amount)} on the way to banks`}
            warn={summary.withdrawals.stuck > 0}
          />
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
              Company wallet
              {summary.is_owner && (
                <button onClick={() => setChangingCompany(true)} style={{ border: 'none', background: 'none', color: 'var(--color-primary-dark)', cursor: 'pointer', font: 'inherit', fontSize: 13, padding: 0 }}>
                  Change
                </button>
              )}
            </div>
            {summary.company ? (
              <>
                <button
                  onClick={() => summary.company?.wallet_id && setOpen(summary.company.wallet_id)}
                  style={{ border: 'none', background: 'none', padding: 0, font: 'inherit', fontSize: 24, fontWeight: 600, cursor: 'pointer', color: 'inherit' }}
                >
                  {naira(summary.company.balance)}
                </button>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{summary.company.email}</div>
              </>
            ) : (
              <div style={{ fontSize: 14, color: '#B42318', marginTop: 6 }}>Not set: discounts and bonuses can't be paid.</div>
            )}
          </div>
        </div>
      )}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'wallets', label: 'Wallets' },
          { key: 'changes', label: 'Balance changes', count: summary?.adjustments_pending || undefined },
        ]}
      />

      {tab === 'changes' ? (
        <BalanceChanges onChanged={refresh} />
      ) : (
        <>
          <PageHeader title="Wallets" count={list.count} noun="wallet" />
          <FilterBar
            search={list.filters.search}
            onSearchChange={(v) => list.setFilter('search', v)}
            searchPlaceholder="Name, email or phone"
            state={list.filters.state}
            onStateChange={(v) => list.setFilter('state', v)}
            stateOptions={list.stateOptions}
            onReset={list.reset}
            extras={[
              {
                label: 'Holder',
                value: list.filters.holder,
                onChange: (v) => list.setFilter('holder', v),
                options: [
                  { label: 'Everyone', value: 'all' },
                  { label: 'Drivers', value: 'driver' },
                  { label: 'Passengers', value: 'passenger' },
                  { label: 'Team (incl. company)', value: 'staff' },
                ],
              },
              {
                label: 'Balance',
                value: list.filters.balance,
                onChange: (v) => list.setFilter('balance', v),
                options: [
                  { label: 'Any', value: 'all' },
                  { label: 'Has money', value: 'funded' },
                  { label: 'Empty (₦0)', value: 'empty' },
                  { label: 'Owing (below ₦0)', value: 'owing' },
                  { label: 'Over ₦1,000', value: 'over_1000' },
                  { label: 'Over ₦10,000', value: 'over_10000' },
                ],
              },
            ]}
          />
          <DataTable
            columns={columns}
            rows={list.rows}
            rowKey={(w) => String(w.id)}
            loading={list.loading}
            error={list.error}
            emptyMessage="No wallets match these filters"
            page={list.page}
            totalPages={list.totalPages}
            count={list.count}
            onPageChange={list.setPage}
            onRowClick={(w) => setOpen(w.id)}
          />
        </>
      )}

      {open !== null && <WalletDetails walletId={open} onClose={() => setOpen(null)} onChanged={refresh} />}
      {changingCompany && summary && <CompanyModal current={summary.company?.email ?? null} onClose={() => setChangingCompany(false)} onDone={loadSummary} />}
    </div>
  );
}
