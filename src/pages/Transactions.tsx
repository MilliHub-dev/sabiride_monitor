import { useCallback, useState } from 'react';
import { errorMessage } from '../api/access';
import { downloadMoneySheet, getPayments, getTransactions, getWithdrawals, naira, type PaymentRow, type TransactionRow, type WithdrawalRow } from '../api/money';
import { listParams } from '../api/records';
import { HeaderActions } from '../components/layout/HeaderSlot';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Chip, Tabs } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { PERM, useCan } from '../hooks/useCan';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { dash, formatDateTime } from '../utils/format';
import WalletDetails, { StatusChip } from './money/WalletDetails';
import DeliveryDetails from './records/DeliveryDetails';
import RideDetails from './records/RideDetails';
import { useDownload } from './records/shared';

type Tab = 'transactions' | 'withdrawals' | 'payments';

const VIEW_ONLY = 'View only: statuses here come from the payment provider and the app. Changing a label would not move any money.';

function TransactionsTab({ onOpenWallet, canExport }: { onOpenWallet: (id: number) => void; canExport: boolean }) {
  const fetcher = useCallback((p: Record<string, string | number>) => getTransactions(p), []);
  const list = useFilteredList<TransactionRow>(fetcher, { type: 'all', status: 'all' });
  const facets = (list.lastData as { facets?: { types?: string[]; statuses?: string[] } } | null)?.facets;
  const download = useDownload(() => downloadMoneySheet('transactions', listParams(list.filters)), (err) => toast.error(errorMessage(err, 'Could not download the spreadsheet.')));

  const columns: Column<TransactionRow>[] = [
    { key: 'date', header: 'Date', render: (t) => formatDateTime(t.timestamp) },
    { key: 'who', header: 'Wallet', render: (t) => dash(t.user?.full_name || t.user?.email) },
    { key: 'type', header: 'Type', render: (t) => t.type },
    { key: 'amount', header: 'Amount', render: (t) => <strong style={{ fontWeight: 600 }}>{naira(t.amount)}</strong> },
    { key: 'fee', header: 'Fee', render: (t) => (t.fee ? naira(t.fee) : '-') },
    { key: 'status', header: 'Status', render: (t) => <StatusChip status={t.status} /> },
    { key: 'ref', header: 'Reference', render: (t) => <code style={{ fontSize: 12 }}>{dash(t.reference)}</code> },
  ];

  return (
    <>
      <HeaderActions>
        {canExport && (
          <button className="pill-btn" onClick={download.start} disabled={download.busy}>
            {download.busy ? 'Preparing…' : 'Download spreadsheet'}
          </button>
        )}
      </HeaderActions>
      <PageHeader title="Transactions" count={list.count} noun="transaction" />
      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Name, email, phone or reference"
        dateFrom={list.filters.dateFrom}
        onDateFromChange={(v) => list.setFilter('dateFrom', v)}
        dateTo={list.filters.dateTo}
        onDateToChange={(v) => list.setFilter('dateTo', v)}
        onReset={list.reset}
        extras={[
          { label: 'Type', value: list.filters.type, onChange: (v) => list.setFilter('type', v), options: [{ label: 'All types', value: 'all' }, ...(facets?.types ?? []).map((t) => ({ label: t, value: t }))] },
          { label: 'Status', value: list.filters.status, onChange: (v) => list.setFilter('status', v), options: [{ label: 'Any', value: 'all' }, ...(facets?.statuses ?? []).map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: s }))] },
        ]}
      />
      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(t) => String(t.id)}
        loading={list.loading}
        error={list.error}
        emptyMessage="No transactions match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={(t) => t.wallet_id && onOpenWallet(t.wallet_id)}
      />
    </>
  );
}

function WithdrawalsTab({ onOpenWallet }: { onOpenWallet: (id: number) => void }) {
  const fetcher = useCallback((p: Record<string, string | number>) => getWithdrawals(p), []);
  const list = useFilteredList<WithdrawalRow>(fetcher, { status: 'all' });
  const counts = (list.lastData as { counts?: Record<string, number> } | null)?.counts ?? {};

  const columns: Column<WithdrawalRow>[] = [
    { key: 'date', header: 'Requested', render: (t) => formatDateTime(t.created_at) },
    { key: 'who', header: 'Name', render: (t) => dash(t.user?.full_name || t.user?.email) },
    { key: 'phone', header: 'Phone', render: (t) => dash(t.user?.phone_number) },
    { key: 'amount', header: 'Amount (incl. fee)', render: (t) => <strong style={{ fontWeight: 600 }}>{naira(t.amount)}</strong> },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <span style={{ display: 'inline-flex', gap: 4 }}>
          <StatusChip status={t.status} />
          {t.stuck && <Chip tone="red">Over an hour</Chip>}
        </span>
      ),
    },
    { key: 'updated', header: 'Last update', render: (t) => formatDateTime(t.updated_at) },
    { key: 'ref', header: 'Reference', render: (t) => <code style={{ fontSize: 12 }}>{t.reference.slice(0, 13)}</code> },
  ];

  return (
    <>
      {counts.stuck > 0 && (
        <div style={{ background: '#FDE8E8', color: '#B42318', borderRadius: 12, padding: '10px 14px', fontSize: 14, marginBottom: 12 }}>
          {counts.stuck} withdrawal{counts.stuck === 1 ? ' has' : 's have'} waited over an hour for the bank. The person can't start another until it finishes. Check it in the Paystack dashboard.{' '}
          <button className="pill-btn" style={{ marginLeft: 6 }} onClick={() => list.setFilter('status', 'stuck')}>
            Show them
          </button>
        </div>
      )}
      <PageHeader title="Withdrawals" count={list.count} noun="withdrawal" />
      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Name, email, phone or reference"
        dateFrom={list.filters.dateFrom}
        onDateFromChange={(v) => list.setFilter('dateFrom', v)}
        dateTo={list.filters.dateTo}
        onDateToChange={(v) => list.setFilter('dateTo', v)}
        onReset={list.reset}
        extras={[
          {
            label: 'Status',
            value: list.filters.status,
            onChange: (v) => list.setFilter('status', v),
            options: [
              { label: 'All', value: 'all' },
              { label: `Waiting for bank${counts.pending ? ` (${counts.pending})` : ''}`, value: 'pending' },
              { label: `Waiting over an hour${counts.stuck ? ` (${counts.stuck})` : ''}`, value: 'stuck' },
              { label: 'Paid out', value: 'success' },
              { label: 'Failed', value: 'failed' },
            ],
          },
        ]}
      />
      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(t) => String(t.id)}
        loading={list.loading}
        error={list.error}
        emptyMessage="No withdrawals match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={(t) => t.wallet_id && onOpenWallet(t.wallet_id)}
      />
    </>
  );
}

const PAY_STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'grey' }> = {
  confirmed: { label: 'Paid', tone: 'green' },
  pending: { label: 'Not paid yet', tone: 'amber' },
  cancelled: { label: 'Cancelled', tone: 'red' },
};

function PaymentsTab({ canExport, canOpen }: { canExport: boolean; canOpen: boolean }) {
  const [open, setOpen] = useState<PaymentRow | null>(null);
  const fetcher = useCallback((p: Record<string, string | number>) => getPayments(p), []);
  const list = useFilteredList<PaymentRow>(fetcher, { status: 'all', kind: 'all' });
  const totals = (list.lastData as { totals?: { charged: number; fare: number; discount: number } } | null)?.totals;
  const download = useDownload(() => downloadMoneySheet('payments', listParams(list.filters)), (err) => toast.error(errorMessage(err, 'Could not download the spreadsheet.')));

  const columns: Column<PaymentRow>[] = [
    { key: 'date', header: 'Date', render: (p) => formatDateTime(p.created_at) },
    { key: 'kind', header: 'For', render: (p) => (p.kind === 'delivery' ? 'Delivery' : 'Ride') },
    { key: 'payer', header: 'Paid by', render: (p) => dash(p.payer?.full_name) },
    { key: 'phone', header: 'Phone', render: (p) => dash(p.payer?.phone_number) },
    { key: 'fare', header: 'Fare', render: (p) => naira(p.fare) },
    { key: 'discount', header: 'Discount', render: (p) => (p.discount ? naira(p.discount) : '-') },
    { key: 'charged', header: 'Charged', render: (p) => <strong style={{ fontWeight: 600 }}>{naira(p.charged)}</strong> },
    {
      key: 'status',
      header: 'Status',
      render: (p) => {
        const s = PAY_STATUS[p.status] ?? { label: p.status, tone: 'grey' as const };
        return <Chip tone={s.tone}>{s.label}</Chip>;
      },
    },
  ];

  return (
    <>
      <HeaderActions>
        {canExport && (
          <button className="pill-btn" onClick={download.start} disabled={download.busy}>
            {download.busy ? 'Preparing…' : 'Download spreadsheet'}
          </button>
        )}
      </HeaderActions>
      {totals && (
        <div className="msg-tiles" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {[
            ['Fares (what drivers earn)', totals.fare],
            ['Discounts (paid by Sabi Ride)', totals.discount],
            ['Charged to customers', totals.charged],
          ].map(([label, value]) => (
            <div key={label as string} className="card" style={{ padding: '14px 18px' }}>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{label}</div>
              <div style={{ fontSize: 24, fontWeight: 600 }}>{naira(value as number)}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>for the filters below</div>
            </div>
          ))}
        </div>
      )}
      <PageHeader title="Payments" count={list.count} noun="payment" />
      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Payer name, email or phone"
        dateFrom={list.filters.dateFrom}
        onDateFromChange={(v) => list.setFilter('dateFrom', v)}
        dateTo={list.filters.dateTo}
        onDateToChange={(v) => list.setFilter('dateTo', v)}
        onReset={list.reset}
        extras={[
          { label: 'For', value: list.filters.kind, onChange: (v) => list.setFilter('kind', v), options: [{ label: 'Rides and deliveries', value: 'all' }, { label: 'Rides', value: 'ride' }, { label: 'Deliveries', value: 'delivery' }] },
          { label: 'Status', value: list.filters.status, onChange: (v) => list.setFilter('status', v), options: [{ label: 'Any', value: 'all' }, { label: 'Paid', value: '1' }, { label: 'Not paid yet', value: '0' }, { label: 'Cancelled', value: '2' }] },
        ]}
      />
      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(p) => p.id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No payments match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={canOpen ? setOpen : undefined}
      />
      {open?.kind === 'ride' && <RideDetails rideId={open.object_id} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {open?.kind === 'delivery' && <DeliveryDetails deliveryId={open.object_id} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </>
  );
}

export default function Transactions() {
  const can = useCan();
  const canExport = can(PERM.export);
  const [tab, setTab] = useState<Tab>('transactions');
  const [wallet, setWallet] = useState<number | null>(null);

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { key: 'transactions', label: 'Transactions' },
            { key: 'withdrawals', label: 'Withdrawals' },
            { key: 'payments', label: 'Ride & delivery payments' },
          ]}
        />
        <span style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 16, maxWidth: 420 }}>{VIEW_ONLY}</span>
      </div>
      {tab === 'transactions' && <TransactionsTab onOpenWallet={setWallet} canExport={canExport} />}
      {tab === 'withdrawals' && <WithdrawalsTab onOpenWallet={setWallet} />}
      {tab === 'payments' && <PaymentsTab canExport={canExport} canOpen={can(PERM.rides)} />}
      {wallet !== null && <WalletDetails walletId={wallet} onClose={() => setWallet(null)} onChanged={() => undefined} />}
    </div>
  );
}
