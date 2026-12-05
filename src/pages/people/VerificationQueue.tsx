import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../../api/access';
import { getVerifications, type VerificationPage } from '../../api/accounts';
import { Tabs, inputStyle } from '../../components/ui/Kit';
import { formatDateTime } from '../../utils/format';
import { VerificationChip } from './shared';

type Status = 'pending' | 'approved' | 'rejected';

export default function VerificationQueue({ refreshKey, onOpen, onCounts }: { refreshKey: number; onOpen: (driverId: string) => void; onCounts: (pending: number) => void }) {
  const [status, setStatus] = useState<Status>('pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<VerificationPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getVerifications({ status, search: search.trim() || undefined, page })
      .then((d) => {
        setData(d);
        setError(null);
        onCounts(d.counts.pending);
      })
      .catch((err) => setError(errorMessage(err, 'Could not load document checks.')));
  }, [status, search, page, onCounts]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, refreshKey, search]);

  const th: React.CSSProperties = { textAlign: 'left', fontWeight: 500, padding: '8px 12px', fontSize: 12, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4, background: 'var(--color-bg)' };
  const td: React.CSSProperties = { padding: '11px 12px', fontSize: 14, borderTop: '1px solid var(--color-border)' };

  return (
    <>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <Tabs<Status>
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
          tabs={[
            { key: 'pending', label: 'Waiting', count: data?.counts.pending },
            { key: 'approved', label: 'Approved', count: data?.counts.approved },
            { key: 'rejected', label: 'Rejected', count: data?.counts.rejected },
          ]}
        />
        <input value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} placeholder="Search name, email or phone" aria-label="Search document checks" style={{ ...inputStyle, width: 280, height: 44, background: 'var(--color-surface)' }} />
      </div>
      {status === 'pending' && <div style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: '-6px 0 10px' }}>Oldest first, so drivers are seen in the order they applied.</div>}
      {error && <div className="card" style={{ padding: 16, color: '#B42318', marginBottom: 12 }}>{error}</div>}
      <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--border-radius-md)', overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>Driver</th>
              <th style={th}>State</th>
              <th style={th}>Type</th>
              <th style={th}>Documents</th>
              <th style={th}>Status</th>
              <th style={th}>{status === 'pending' ? 'Sent' : 'Decided'}</th>
            </tr>
          </thead>
          <tbody>
            {!data ? (
              <tr>
                <td colSpan={6} style={{ ...td, textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>
                  Loading…
                </td>
              </tr>
            ) : !data.results.length ? (
              <tr>
                <td colSpan={6} style={{ ...td, textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>
                  {status === 'pending' ? 'Nothing waiting. All caught up.' : 'None yet.'}
                </td>
              </tr>
            ) : (
              data.results.map((r) => (
                <tr key={r.driver_id} className="row-clickable" onClick={() => onOpen(r.driver_id)} style={{ cursor: 'pointer' }}>
                  <td style={td}>
                    <div style={{ fontWeight: 500 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{r.email}</div>
                  </td>
                  <td style={td}>{r.state ?? '-'}</td>
                  <td style={td}>{r.driver_type === 0 ? 'Dispatch' : 'Ride'}</td>
                  <td style={td}>{r.documents_sent} files</td>
                  <td style={td}>
                    <VerificationChip status={r.status} />
                    {r.status === 'rejected' && r.comment && <div style={{ fontSize: 12, color: 'var(--color-text-muted)', maxWidth: 260 }}>{r.comment}</div>}
                  </td>
                  <td style={{ ...td, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)' }}>{formatDateTime(status === 'pending' ? r.submitted_at : r.updated_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {data && data.total_pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, alignItems: 'center', marginTop: 10, fontSize: 13 }}>
          <button type="button" className="pill-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          Page {page} of {data.total_pages}
          <button type="button" className="pill-btn" disabled={page >= data.total_pages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}
