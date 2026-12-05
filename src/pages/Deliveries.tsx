import { useCallback, useState } from 'react';
import { errorMessage } from '../api/access';
import { DELIVERY_STATUS, downloadSpreadsheet, getDeliveries, listParams, type DeliveryPage, type DeliveryRow, type DeliveryStatus } from '../api/records';
import { HeaderActions } from '../components/layout/HeaderSlot';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Chip } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { PERM, useCan } from '../hooks/useCan';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { dash, formatDateTime } from '../utils/format';
import DeliveryDetails from './records/DeliveryDetails';
import { shortId, useDownload } from './records/shared';

const columns: Column<DeliveryRow>[] = [
  { key: 'id', header: 'Delivery', render: (d) => <code style={{ fontFamily: 'monospace', fontSize: 12 }}>{shortId(d.id)}</code> },
  { key: 'sender', header: 'Sender', render: (d) => dash(d.sender?.full_name) },
  { key: 'sphone', header: 'Sender phone', render: (d) => dash(d.sender?.phone_number) },
  { key: 'recipient', header: 'Recipient', render: (d) => dash(d.recipient_name) },
  { key: 'driver', header: 'Driver', render: (d) => dash(d.driver?.full_name) },
  { key: 'route', header: 'From → to', render: (d) => <span style={{ fontSize: 13 }}>{`${d.pickup || '-'} → ${d.destination || '-'}`}</span> },
  {
    key: 'status',
    header: 'Status',
    render: (d) => {
      const s = DELIVERY_STATUS[d.status] ?? { label: d.status, tone: 'grey' as const };
      return <Chip tone={s.tone}>{s.label}</Chip>;
    },
  },
  { key: 'created', header: 'Requested', render: (d) => formatDateTime(d.created_at) },
];

const ORDER: DeliveryStatus[] = ['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'];

export default function Deliveries() {
  const can = useCan();
  const canExport = can(PERM.export);
  const [open, setOpen] = useState<string | null>(null);
  const fetcher = useCallback((params: Record<string, string | number>) => getDeliveries(params), []);
  const list = useFilteredList<DeliveryRow>(fetcher, { status: 'all' });
  const counts = (list.lastData as DeliveryPage | null)?.facets?.counts;
  const openCount = counts ? counts.PENDING + counts.ASSIGNED + counts.PICKED_UP + counts.IN_TRANSIT : undefined;

  const download = useDownload(
    () => downloadSpreadsheet('deliveries', listParams(list.filters)),
    (err) => toast.error(errorMessage(err, 'Could not download the spreadsheet.')),
  );

  return (
    <div style={{ padding: 24 }}>
      <HeaderActions>
        {canExport && (
          <button className="pill-btn" onClick={download.start} disabled={download.busy}>
            {download.busy ? 'Preparing…' : 'Download spreadsheet'}
          </button>
        )}
      </HeaderActions>
      <PageHeader title="Deliveries" count={list.count} noun="delivery" plural="deliveries" />

      {counts && (
        <div className="msg-tiles" style={{ marginBottom: 16 }}>
          {[
            { key: 'open', label: 'In progress', value: openCount },
            { key: 'DELIVERED', label: 'Delivered', value: counts.DELIVERED },
            { key: 'CANCELLED', label: 'Cancelled', value: counts.CANCELLED },
            { key: 'PENDING', label: 'Waiting for a driver', value: counts.PENDING },
          ].map((t) => (
            <button
              key={t.key}
              className="card"
              onClick={() => list.setFilter('status', list.filters.status === t.key ? 'all' : t.key)}
              aria-pressed={list.filters.status === t.key}
              style={{ textAlign: 'left', padding: '14px 18px', cursor: 'pointer', font: 'inherit', border: list.filters.status === t.key ? '1px solid var(--color-primary)' : undefined }}
            >
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{t.label}</div>
              <div style={{ fontSize: 26, fontWeight: 600 }}>{t.value ?? '-'}</div>
            </button>
          ))}
        </div>
      )}

      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Sender, recipient or driver name / phone"
        state={list.filters.state}
        onStateChange={(v) => list.setFilter('state', v)}
        stateOptions={list.stateOptions}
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
            options: [{ label: 'All', value: 'all' }, { label: 'In progress', value: 'open' }, ...ORDER.map((s) => ({ label: DELIVERY_STATUS[s].label, value: s }))],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(d) => d.id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No deliveries match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={(d) => setOpen(d.id)}
      />

      {open && <DeliveryDetails deliveryId={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </div>
  );
}
