import { useCallback, useState } from 'react';
import { getNotificationRecipients, getNotifications, type NotificationRecipient, type NotificationRow } from '../api/system';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Modal } from '../components/ui/Kit';
import { useFilteredList } from '../hooks/useFilteredList';
import { formatDateTime } from '../utils/format';

const columns: Column<NotificationRow>[] = [
  { key: 'when', header: 'Sent', render: (n) => formatDateTime(n.created_at) },
  { key: 'message', header: 'What people saw', render: (n) => n.message },
  { key: 'to', header: 'Went to', render: (n) => `${n.recipients.toLocaleString()} ${n.recipients === 1 ? 'person' : 'people'}` },
];

const recipientColumns: Column<NotificationRecipient>[] = [
  { key: 'name', header: 'Name', render: (r) => r.full_name },
  { key: 'phone', header: 'Phone', render: (r) => r.phone_number || '-' },
  { key: 'email', header: 'Email', render: (r) => r.email },
  { key: 'who', header: 'Uses Sabi as', render: (r) => [r.driver_id && 'Driver', r.passenger_id && 'Passenger'].filter(Boolean).join(' & ') || '-' },
];

function Recipients({ note, onClose }: { note: NotificationRow; onClose: () => void }) {
  const fetcher = useCallback((p: Record<string, string | number>) => getNotificationRecipients(note.id)(p), [note.id]);
  const list = useFilteredList<NotificationRecipient>(fetcher);
  return (
    <Modal title="Who got this notification" onClose={onClose} width={760}>
      <p style={{ marginTop: 0, fontSize: 14 }}>
        “{note.message}” · {formatDateTime(note.created_at)}
      </p>
      <FilterBar search={list.filters.search} onSearchChange={(v) => list.setFilter('search', v)} searchPlaceholder="Name, phone or email" onReset={list.reset} />
      <DataTable columns={recipientColumns} rows={list.rows} rowKey={(r) => r.user_id} loading={list.loading} error={list.error} emptyMessage="Nobody matches." page={list.page} totalPages={list.totalPages} count={list.count} onPageChange={list.setPage} />
    </Modal>
  );
}

/** Every notification shown in people's app notification list: automatic ones and those sent from Messages. */
export default function NotificationHistory() {
  const list = useFilteredList<NotificationRow>(getNotifications);
  const [open, setOpen] = useState<NotificationRow | null>(null);
  return (
    <div>
      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Words in the notification"
        dateFrom={list.filters.dateFrom}
        onDateFromChange={(v) => list.setFilter('dateFrom', v)}
        dateTo={list.filters.dateTo}
        onDateToChange={(v) => list.setFilter('dateTo', v)}
        onReset={list.reset}
      />
      <DataTable columns={columns} rows={list.rows} rowKey={(n) => String(n.id)} loading={list.loading} error={list.error} emptyMessage="No notifications in this period." page={list.page} totalPages={list.totalPages} count={list.count} onPageChange={list.setPage} onRowClick={setOpen} />
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>To send a new one, use Messages and choose push notification. Click a row to see who got it.</div>
      {open && <Recipients note={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
