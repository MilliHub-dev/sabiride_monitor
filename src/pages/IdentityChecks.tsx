import { useState } from 'react';
import { getIdentityChecks, type IdentityRow } from '../api/accounts';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Chip } from '../components/ui/Kit';
import { useFilteredList } from '../hooks/useFilteredList';
import { formatDateTime } from '../utils/format';
import { IdentityModal } from './people/IdentityModal';

const RESULT_PILLS = [
  ['all', 'All'],
  ['not_passed', 'Not passed'],
  ['passed', 'Passed'],
] as const;

const columns: Column<IdentityRow>[] = [
  {
    key: 'person',
    header: 'Person',
    render: (r) => (
      <div>
        <div style={{ fontWeight: 500 }}>{r.user.full_name}</div>
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{r.user.phone_number || r.user.email}</div>
      </div>
    ),
  },
  { key: 'who', header: 'Uses Sabi as', render: (r) => [r.user.driver_id && 'Driver', r.user.passenger_id && 'Passenger'].filter(Boolean).join(' & ') || '-' },
  { key: 'result', header: 'Result', render: (r) => (r.is_verified ? <Chip tone="green">Passed</Chip> : <Chip tone="red">Not passed</Chip>) },
  { key: 'reason', header: 'Reason', render: (r) => <span style={{ fontSize: 13 }}>{r.reason || '-'}</span> },
  { key: 'state', header: 'State', render: (r) => r.user.state || '-' },
  { key: 'when', header: 'Last changed', render: (r) => formatDateTime(r.updated_at) },
];

/** Selfie identity checks from Dojah, with a manual decision when the check got it wrong. */
export default function IdentityChecks() {
  const list = useFilteredList<IdentityRow>(getIdentityChecks, { result: 'all', who: 'all' });
  const counts = (list.lastData as { counts?: { passed: number; not_passed: number } } | null)?.counts;
  const [open, setOpen] = useState<IdentityRow | null>(null);

  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {RESULT_PILLS.map(([k, label]) => (
          <button key={k} className={`pill-btn${list.filters.result === k ? ' dark' : ''}`} onClick={() => list.setFilter('result', k)}>
            {label}
            {counts && k !== 'all' ? ` ${counts[k]}` : ''}
          </button>
        ))}
      </div>
      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Name, phone, email or Dojah reference"
        extras={[
          {
            label: 'Uses Sabi as',
            value: list.filters.who,
            options: [
              { label: 'Everyone', value: 'all' },
              { label: 'Drivers', value: 'driver' },
              { label: 'Passengers', value: 'passenger' },
            ],
            onChange: (v) => list.setFilter('who', v),
          },
        ]}
        onReset={list.reset}
      />
      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No identity checks match."
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={setOpen}
      />
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>Checks arrive from Dojah when someone takes a selfie in the app. Click a row to see the photo or change the result.</div>
      {open && <IdentityModal check={open} name={open.user.full_name} canDecide onClose={() => setOpen(null)} onDecided={() => list.reload()} />}
    </div>
  );
}
