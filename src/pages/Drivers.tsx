import { useCallback, useEffect, useState } from 'react';
import { getVerifications } from '../api/accounts';
import { useNavigate } from 'react-router-dom';
import { getMonitorDrivers, type MonitorDriver } from '../api/monitor';
import { HeaderActions } from '../components/layout/HeaderSlot';
import { Tabs } from '../components/ui/Kit';
import { PERM, useCan } from '../hooks/useCan';
import DriverProfile from './people/DriverProfile';
import VerificationQueue from './people/VerificationQueue';
import { useFilteredList } from '../hooks/useFilteredList';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import PageHeader from '../components/ui/PageHeader';
import { formatDateTime, dash } from '../utils/format';

const columns: Column<MonitorDriver>[] = [
  { key: 'name', header: 'Driver', render: (d) => dash(d.full_name) },
  { key: 'phone', header: 'Phone', render: (d) => dash(d.phone_number) },
  { key: 'email', header: 'Email', render: (d) => dash(d.email) },
  { key: 'state', header: 'State', render: (d) => dash(d.state) },
  {
    key: 'type',
    header: 'Type',
    render: (d) => (d.driver_type === 0 ? 'Dispatch rider' : 'Driver'),
  },
  {
    key: 'online',
    header: 'Status',
    render: (d) => (
      <span style={{ color: d.is_online ? 'var(--color-primary)' : 'var(--color-text-muted)' }}>
        {d.is_online ? 'Online' : 'Offline'}
      </span>
    ),
  },
  { key: 'rating', header: 'Rating', render: (d) => (d.rating_score ?? '—') },
  { key: 'joined', header: 'Joined', render: (d) => formatDateTime(d.date_joined) },
];

type Tab = 'all' | 'checks';
type Picked = { id: string; name: string; email: string; phone: string | null; kind: 'driver' };

export default function Drivers() {
  const can = useCan();
  const navigate = useNavigate();
  const canVerify = can(PERM.driversVerify);
  const canMessage = can(PERM.messagesSend);
  const [tab, setTab] = useState<Tab>('all');
  const [open, setOpen] = useState<{ id: string; tab?: 'documents' } | null>(null);
  const [picked, setPicked] = useState<Map<string, Picked>>(new Map());
  const [pending, setPending] = useState<number | undefined>(undefined);
  const [queueKey, setQueueKey] = useState(0);
  const onCounts = useCallback((n: number) => setPending(n), []);
  // Show how many document checks are waiting before the tab is opened.
  useEffect(() => {
    if (canVerify) getVerifications({ status: 'pending' }).then((d) => setPending(d.counts.pending)).catch(() => undefined);
  }, [canVerify, queueKey]);
  const fetcher = useCallback(
    (params: Record<string, string | number>) => getMonitorDrivers(params),
    [],
  );
  const list = useFilteredList<MonitorDriver>(fetcher, {
    is_online: 'all',
    driver_type: 'all',
  });

  const selected = new Set(picked.keys());
  const onSelectedChange = (next: Set<string>, rows: MonitorDriver[]) => {
    const m = new Map(picked);
    rows.forEach((d) => (next.has(d.driver_id) ? m.set(d.driver_id, { id: d.id, name: d.full_name, email: d.email, phone: d.phone_number, kind: 'driver' }) : m.delete(d.driver_id)));
    setPicked(m);
  };

  return (
    <div style={{ padding: 24 }}>
      <HeaderActions>
        {canMessage && picked.size > 0 && tab === 'all' && (
          <>
            <button className="pill-btn" onClick={() => setPicked(new Map())}>
              Clear
            </button>
            <button className="pill-btn dark" onClick={() => navigate('/messages', { state: { people: [...picked.values()] } })}>
              Message {picked.size} selected
            </button>
          </>
        )}
      </HeaderActions>
      {canVerify && (
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { key: 'all', label: 'All drivers' },
            { key: 'checks', label: 'Document checks', count: pending },
          ]}
        />
      )}
      {tab === 'checks' && canVerify ? (
        <VerificationQueue refreshKey={queueKey} onCounts={onCounts} onOpen={(id) => setOpen({ id, tab: 'documents' })} />
      ) : (
      <>
      <PageHeader title="Sabi Drivers" count={list.count} noun="driver" />

      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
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
            label: 'Availability',
            value: list.filters.is_online,
            onChange: (v) => list.setFilter('is_online', v),
            options: [
              { label: 'All', value: 'all' },
              { label: 'Online', value: 'true' },
              { label: 'Offline', value: 'false' },
            ],
          },
          {
            label: 'Driver type',
            value: list.filters.driver_type,
            onChange: (v) => list.setFilter('driver_type', v),
            options: [
              { label: 'All', value: 'all' },
              { label: 'Dispatch rider', value: '0' },
              { label: 'Driver', value: '1' },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(d) => d.driver_id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No drivers match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={(d) => setOpen({ id: d.driver_id })}
        selected={canMessage ? selected : undefined}
        onSelectedChange={canMessage ? onSelectedChange : undefined}
      />
      </>
      )}
      {open && (
        <DriverProfile
          driverId={open.id}
          startTab={open.tab}
          onClose={() => setOpen(null)}
          onChanged={() => {
            list.reload();
            setQueueKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
