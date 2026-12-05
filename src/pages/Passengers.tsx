import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMonitorPassengers, type MonitorPassenger } from '../api/monitor';
import { HeaderActions } from '../components/layout/HeaderSlot';
import { PERM, useCan } from '../hooks/useCan';
import PassengerProfile from './people/PassengerProfile';
import { useFilteredList } from '../hooks/useFilteredList';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import PageHeader from '../components/ui/PageHeader';
import { formatDateTime, dash } from '../utils/format';

const columns: Column<MonitorPassenger>[] = [
  { key: 'name', header: 'Passenger', render: (p) => dash(p.full_name) },
  { key: 'phone', header: 'Phone', render: (p) => dash(p.phone_number) },
  { key: 'email', header: 'Email', render: (p) => dash(p.email) },
  { key: 'state', header: 'State', render: (p) => dash(p.state) },
  {
    key: 'online',
    header: 'Status',
    render: (p) => (
      <span style={{ color: p.is_online ? 'var(--color-primary)' : 'var(--color-text-muted)' }}>
        {p.is_online ? 'Online' : 'Offline'}
      </span>
    ),
  },
  { key: 'joined', header: 'Signed up', render: (p) => formatDateTime(p.created_at) },
];

type Picked = { id: string; name: string; email: string; phone: string | null; kind: 'passenger' };

export default function Passengers() {
  const can = useCan();
  const navigate = useNavigate();
  const canMessage = can(PERM.messagesSend);
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<Map<string, Picked>>(new Map());
  const fetcher = useCallback(
    (params: Record<string, string | number>) => getMonitorPassengers(params),
    [],
  );
  const list = useFilteredList<MonitorPassenger>(fetcher, { is_online: 'all' });

  const selected = new Set(picked.keys());
  const onSelectedChange = (next: Set<string>, rows: MonitorPassenger[]) => {
    const m = new Map(picked);
    rows.forEach((p) => (next.has(p.passenger_id) ? m.set(p.passenger_id, { id: p.id, name: p.full_name, email: p.email, phone: p.phone_number, kind: 'passenger' }) : m.delete(p.passenger_id)));
    setPicked(m);
  };

  return (
    <div style={{ padding: 24 }}>
      <HeaderActions>
        {canMessage && picked.size > 0 && (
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
      <PageHeader title="Sabi Passengers" count={list.count} noun="passenger" />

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
        ]}
      />

      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(p) => p.passenger_id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No passengers match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={(p) => setOpen(p.passenger_id)}
        selected={canMessage ? selected : undefined}
        onSelectedChange={canMessage ? onSelectedChange : undefined}
      />
      {open && <PassengerProfile passengerId={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </div>
  );
}
