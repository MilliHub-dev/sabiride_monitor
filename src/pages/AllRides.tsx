import { useCallback, useState } from 'react';
import { errorMessage } from '../api/access';
import { getMonitorRides, type MonitorRide } from '../api/monitor';
import { cancelRides, downloadSpreadsheet, listParams } from '../api/records';
import { HeaderActions } from '../components/layout/HeaderSlot';
import { PERM, useCan } from '../hooks/useCan';
import { toast } from '../store/useToastStore';
import RideDetails from './records/RideDetails';
import { ReasonModal, useDownload } from './records/shared';
import { useFilteredList } from '../hooks/useFilteredList';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import PageHeader from '../components/ui/PageHeader';
import { formatDateTime, dash } from '../utils/format';

// Values as the backend stores them (RideStatus / ServiceType).
const STATUS_COLOURS: Record<string, string> = {
  active: 'var(--color-primary)',
  matched: 'var(--color-warning)',
  complete: 'var(--color-text-secondary)',
  cancel: 'var(--color-danger)',
};

const columns: Column<MonitorRide>[] = [
  {
    key: 'id',
    header: 'Ride',
    render: (r) => (
      <code style={{ fontFamily: 'monospace', fontSize: 12 }}>
        {r.id.slice(-8).toUpperCase()}
      </code>
    ),
  },
  { key: 'passenger', header: 'Passenger', render: (r) => dash(r.passenger?.full_name) },
  { key: 'pphone', header: 'Passenger phone', render: (r) => dash(r.passenger?.phone_number) },
  { key: 'driver', header: 'Driver', render: (r) => dash(r.driver?.full_name) },
  { key: 'state', header: 'State', render: (r) => dash(r.passenger?.state) },
  { key: 'service', header: 'Service', render: (r) => dash(r.service_type) },
  {
    key: 'riders',
    header: 'Riders',
    render: (r) => r.participant_count,
  },
  {
    key: 'status',
    header: 'Status',
    render: (r) => (
      <span style={{ color: STATUS_COLOURS[r.status] ?? 'var(--color-text-secondary)' }}>
        {r.status}
      </span>
    ),
  },
  { key: 'created', header: 'Created', render: (r) => formatDateTime(r.created_at) },
];

const FINISHED = ['complete', 'cancel'];

export default function AllRides() {
  const can = useCan();
  const canManage = can(PERM.ridesManage);
  const canExport = can(PERM.export);
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [cancelling, setCancelling] = useState(false);
  const fetcher = useCallback(
    (params: Record<string, string | number>) => getMonitorRides(params),
    [],
  );
  const list = useFilteredList<MonitorRide>(fetcher, {
    status: 'all',
    service_type: 'all',
  });

  const download = useDownload(
    () => downloadSpreadsheet('rides', listParams(list.filters)),
    (err) => toast.error(errorMessage(err, 'Could not download the spreadsheet.')),
  );
  // Only rides that can still be cancelled are tickable.
  const onSelectedChange = (next: Set<string>) =>
    setPicked(new Set([...next].filter((id) => !FINISHED.includes(list.rows.find((r) => r.id === id)?.status ?? ''))));

  return (
    <div style={{ padding: 24 }}>
      <HeaderActions>
        {canManage && picked.size > 0 && (
          <>
            <button className="pill-btn" onClick={() => setPicked(new Set())}>
              Clear
            </button>
            <button className="pill-btn dark" onClick={() => setCancelling(true)}>
              Cancel {picked.size} selected
            </button>
          </>
        )}
        {canExport && (
          <button className="pill-btn" onClick={download.start} disabled={download.busy}>
            {download.busy ? 'Preparing…' : 'Download spreadsheet'}
          </button>
        )}
      </HeaderActions>
      <PageHeader title="All Rides" count={list.count} noun="ride" />

      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Passenger or driver name / phone"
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
            options: [
              { label: 'All', value: 'all' },
              { label: 'Matched', value: 'matched' },
              { label: 'Active', value: 'active' },
              { label: 'Completed', value: 'complete' },
              { label: 'Cancelled', value: 'cancel' },
            ],
          },
          {
            label: 'Service',
            value: list.filters.service_type,
            onChange: (v) => list.setFilter('service_type', v),
            options: [
              { label: 'All', value: 'all' },
              { label: 'Standard', value: 'standard' },
              { label: 'Shared', value: 'shared' },
              { label: 'Group', value: 'group' },
              { label: 'Dispatch', value: 'dispatch' },
              { label: 'Luxury', value: 'luxury' },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No rides match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={(r) => setOpen(r.id)}
        selected={canManage ? picked : undefined}
        onSelectedChange={canManage ? onSelectedChange : undefined}
      />

      {open && <RideDetails rideId={open} onClose={() => setOpen(null)} onChanged={list.reload} />}

      {cancelling && (
        <ReasonModal
          title={`Cancel ${picked.size} ride${picked.size === 1 ? '' : 's'}?`}
          intro="Rides with a driver are cancelled the same way as when the driver cancels. Rides that finish in the meantime are skipped. This can't be undone."
          hint="Saved in the activity log with your name."
          confirmLabel={`Cancel ${picked.size} ride${picked.size === 1 ? '' : 's'}`}
          onClose={() => setCancelling(false)}
          onConfirm={async (reason) => {
            try {
              const res = await cancelRides([...picked], reason);
              const parts = [`${res.cancelled} cancelled`];
              if (res.skipped) parts.push(`${res.skipped} already finished`);
              if (res.failed.length) parts.push(`${res.failed.length} failed`);
              (res.failed.length ? toast.error : toast.success)(parts.join(', ') + '.');
              setPicked(new Set());
              setCancelling(false);
              list.reload();
            } catch (err) {
              toast.error(errorMessage(err));
            }
          }}
        />
      )}
    </div>
  );
}
