import { useCallback, useState } from 'react';
import { errorMessage } from '../../api/access';
import { naira } from '../../api/money';
import { REDEMPTION_STATUS, getRedemptions, retryRedemptions, type Redemption } from '../../api/pricing';
import DataTable, { type Column } from '../../components/ui/DataTable';
import FilterBar from '../../components/ui/FilterBar';
import { Button, Chip } from '../../components/ui/Kit';
import { useFilteredList } from '../../hooks/useFilteredList';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';

const PILLS = [
  ['waiting', 'Driver waiting over 10 min'],
  ['applied', 'Not paid yet'],
  ['settled', 'Paid to driver'],
  ['reversed', 'Cancelled'],
  ['all', 'All'],
] as const;

/** Every use of a discount (or of one discount), with "retry paying the driver". */
export default function Redemptions({ campaignId, canManage, onChanged, compact }: { campaignId?: string; canManage: boolean; onChanged?: () => void; compact?: boolean }) {
  const fetcher = useCallback((params: Record<string, string | number>) => getRedemptions({ ...params, ...(campaignId ? { campaign: campaignId } : {}) }), [campaignId]);
  const list = useFilteredList<Redemption>(fetcher, { status: 'all' });
  const counts = (list.lastData as { counts?: Record<string, number> } | null)?.counts ?? {};
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const retry = async (ids?: string[]) => {
    setBusy(true);
    try {
      const r = await retryRedemptions(ids);
      const why = Array.from(new Set(r.skipped.map((s) => s.reason))).join(', ');
      if (r.queued) toast.success(`Paying ${r.queued} driver${r.queued === 1 ? '' : 's'} now.${r.skipped.length ? ` Skipped ${r.skipped.length} (${why}).` : ''}`);
      else toast.error(r.skipped.length ? `Nothing to pay: ${why}.` : 'Nothing is waiting.');
      setTicked(new Set());
      list.reload();
      onChanged?.();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Redemption>[] = [
    { key: 'when', header: 'When', render: (r) => formatDateTime(r.created_at) },
    ...(campaignId ? [] : [{ key: 'campaign', header: 'Discount', render: (r: Redemption) => (r.campaign.code ? `${r.campaign.name} (${r.campaign.code})` : r.campaign.name) }]),
    { key: 'passenger', header: 'Passenger', render: (r) => r.passenger?.full_name ?? '-' },
    { key: 'driver', header: 'Driver', render: (r) => r.driver?.full_name ?? '-' },
    { key: 'fare', header: 'Fare', render: (r) => naira(r.gross_amount) },
    { key: 'off', header: 'Discount', render: (r) => <strong style={{ fontWeight: 600 }}>{naira(r.discount_amount)}</strong> },
    {
      key: 'status',
      header: 'Driver paid?',
      render: (r) => (
        <span title={r.failure_reason || undefined}>
          <Chip tone={REDEMPTION_STATUS[r.status].tone}>{REDEMPTION_STATUS[r.status].label}</Chip>
          {r.status === 'applied' && !r.trip_finished && <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>Trip still going</span>}
          {r.failure_reason && r.status === 'applied' && <span style={{ display: 'block', fontSize: 12, color: '#B42318', marginTop: 2, maxWidth: 260 }}>{r.failure_reason}</span>}
        </span>
      ),
    },
  ];

  const retryable = list.rows.filter((r) => ticked.has(r.id) && r.can_retry).map((r) => r.id);

  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
        {PILLS.map(([k, label]) => (
          <button key={k} className={`pill-btn${list.filters.status === k ? ' dark' : ''}`} onClick={() => list.setFilter('status', k)}>
            {label}
            {k !== 'all' && counts[k] !== undefined ? ` ${counts[k]}` : ''}
          </button>
        ))}
        {canManage && (
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {retryable.length > 0 && (
              <Button small tone="green" disabled={busy} onClick={() => retry(retryable)}>
                Retry paying {retryable.length} driver{retryable.length === 1 ? '' : 's'}
              </Button>
            )}
            {!campaignId && (counts.waiting ?? 0) > 0 && (
              <Button small tone="light" disabled={busy} onClick={() => window.confirm('Pay every driver still waiting for a discount on a finished trip?') && retry()}>
                Retry all waiting
              </Button>
            )}
          </span>
        )}
      </div>
      {!compact && (
        <FilterBar search={list.filters.search} onSearchChange={(v) => list.setFilter('search', v)} searchPlaceholder="Passenger, driver, discount or ride id" onReset={list.reset} />
      )}
      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        emptyMessage={list.filters.status === 'waiting' ? 'No driver is waiting for a discount payment.' : 'No discount uses here.'}
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        selected={canManage ? ticked : undefined}
        onSelectedChange={canManage ? (next) => setTicked(next) : undefined}
      />
      {canManage && (
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
          Drivers are normally paid automatically when the trip finishes. Retry only pays for finished trips, and never pays twice.
        </div>
      )}
    </div>
  );
}
