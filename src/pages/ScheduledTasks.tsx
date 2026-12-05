import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import { getTasks, runTask, switchTask, type ScheduledTask } from '../api/system';
import DataTable, { type Column } from '../components/ui/DataTable';
import { Button, Chip } from '../components/ui/Kit';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';
import { Notice } from './pricing/shared';

/** The automatic background jobs: what they do, how often, and on/off. */
export default function ScheduledTasks() {
  const [rows, setRows] = useState<ScheduledTask[]>([]);
  const [checked, setChecked] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await getTasks();
      setRows(r.results);
      setChecked(r.checked_names);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const flip = async (t: ScheduledTask) => {
    if (t.enabled && !window.confirm(`Switch off "${t.label}"? It stops running until someone switches it back on.`)) return;
    setBusy(t.id);
    try {
      const next = await switchTask(t.id, !t.enabled);
      setRows((rs) => rs.map((r) => (r.id === t.id ? next : r)));
      toast.success(next.enabled ? 'Switched on.' : 'Switched off.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const run = async (t: ScheduledTask) => {
    if (!window.confirm(`Run "${t.label}" once now? It does exactly what the automatic run does.`)) return;
    setBusy(t.id);
    try {
      await runTask(t.id);
      toast.success('Started. It runs in the background; check back in a minute.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const broken = rows.filter((t) => t.known === false && t.enabled);

  const columns: Column<ScheduledTask>[] = [
    {
      key: 'what',
      header: 'Job',
      render: (t) => (
        <div>
          <div style={{ fontWeight: 500 }}>{t.label}</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{t.name}</div>
          {t.known === false && <div style={{ fontSize: 12, color: '#B42318', marginTop: 2 }}>Broken: “{t.task}” doesn't exist in the code, so it can't run.</div>}
        </div>
      ),
    },
    { key: 'when', header: 'How often', render: (t) => t.schedule + (t.one_off ? ' (once only)' : '') },
    { key: 'last', header: 'Last ran', render: (t) => (t.last_run_at ? formatDateTime(t.last_run_at) : 'Never') },
    { key: 'count', header: 'Runs', render: (t) => t.total_run_count.toLocaleString() },
    { key: 'status', header: 'Status', render: (t) => (t.enabled ? <Chip tone="green">On</Chip> : <Chip tone="grey">Off</Chip>) },
    {
      key: 'actions',
      header: '',
      render: (t) => (
        <span style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
          <Button small tone="light" disabled={busy === t.id || t.known === false} onClick={() => run(t)}>
            Run now
          </Button>
          <Button small tone={t.enabled ? 'light' : 'green'} disabled={busy === t.id || (!t.enabled && t.known === false)} title={!t.enabled && t.known === false ? "Can't run, so there's no point switching it on" : undefined} onClick={() => flip(t)}>
            {t.enabled ? 'Switch off' : 'Switch on'}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div>
      {broken.length > 0 && (
        <Notice tone="warn">
          {broken.length === 1 ? 'One job points' : `${broken.length} jobs point`} at a name that doesn't exist in the code, so {broken.length === 1 ? 'it fails' : 'they fail'} every time. This is usually an old entry left behind after a rename. Switch {broken.length === 1 ? 'it' : 'them'} off.
        </Notice>
      )}
      {!checked && <Notice tone="info">Couldn't check the job names against the code just now, so broken jobs aren't marked.</Notice>}
      <DataTable columns={columns} rows={rows} rowKey={(t) => String(t.id)} loading={loading} error={error} emptyMessage="No scheduled jobs. The background scheduler adds them when it starts." page={1} totalPages={1} count={rows.length} onPageChange={() => {}} />
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
        Adding jobs or changing how often they run is done in the server code, so a typo can't silently break one. Switching on or off takes effect within a few seconds, no restart needed. Every change is in the activity log.
      </div>
    </div>
  );
}
