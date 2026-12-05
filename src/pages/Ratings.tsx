import { useCallback, useState } from 'react';
import { getRatings, type RatingPage, type RatingRow } from '../api/records';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Chip } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { useFilteredList } from '../hooks/useFilteredList';
import { dash, formatDateTime } from '../utils/format';
import DeliveryDetails from './records/DeliveryDetails';
import RideDetails from './records/RideDetails';
import { Stars, TAG_LABEL } from './records/shared';

const columns: Column<RatingRow>[] = [
  { key: 'stars', header: 'Stars', render: (r) => <Stars n={r.stars} /> },
  {
    key: 'comment',
    header: 'Comment',
    render: (r) =>
      r.comment ? (
        <span style={{ display: 'inline-block', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' }} title={r.comment}>
          {r.comment}
        </span>
      ) : (
        <span style={{ color: 'var(--color-text-muted)' }}>-</span>
      ),
  },
  {
    key: 'tags',
    header: 'Tags',
    render: (r) => (
      <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
        {r.tags.length ? r.tags.map((t) => <Chip key={t}>{TAG_LABEL[t] ?? t}</Chip>) : <span style={{ color: 'var(--color-text-muted)' }}>-</span>}
      </span>
    ),
  },
  { key: 'by', header: 'From', render: (r) => dash(r.passenger?.full_name) },
  { key: 'driver', header: 'Driver', render: (r) => dash(r.driver?.full_name) },
  { key: 'kind', header: 'For', render: (r) => (r.kind === 'delivery' ? 'Delivery' : 'Ride') },
  { key: 'created', header: 'Date', render: (r) => formatDateTime(r.created_at) },
];

export default function Ratings() {
  const [open, setOpen] = useState<RatingRow | null>(null);
  const fetcher = useCallback((params: Record<string, string | number>) => getRatings(params), []);
  const list = useFilteredList<RatingRow>(fetcher, { kind: 'all', stars: 'all', tag: 'all' });
  const summary = (list.lastData as RatingPage | null)?.summary;
  const biggest = summary ? Math.max(1, ...Object.values(summary.by_stars)) : 1;

  return (
    <div style={{ padding: 24 }}>
      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 220px) minmax(260px, 1fr) minmax(260px, 1fr)', gap: 14, marginBottom: 16 }} className="ratings-summary">
          <div className="card" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Average rating</div>
            <div style={{ fontSize: 40, fontWeight: 600, lineHeight: 1.15 }}>{summary.average?.toFixed(1) ?? '-'}</div>
            {summary.average !== null && <Stars n={Math.round(summary.average)} />}
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 4 }}>
              from {summary.total.toLocaleString()} rating{summary.total === 1 ? '' : 's'}
            </div>
          </div>

          <div className="card" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 8 }}>Ratings by stars</div>
            {[5, 4, 3, 2, 1].map((n) => {
              const count = summary.by_stars[String(n)] ?? 0;
              return (
                <button
                  key={n}
                  onClick={() => list.setFilter('stars', list.filters.stars === String(n) ? 'all' : String(n))}
                  title={`${count} rating${count === 1 ? '' : 's'} with ${n} star${n === 1 ? '' : 's'}`}
                  style={{ display: 'grid', gridTemplateColumns: '28px 1fr 36px', alignItems: 'center', gap: 8, width: '100%', border: 'none', background: 'none', padding: '3px 0', cursor: 'pointer', font: 'inherit', fontSize: 13, color: 'var(--color-text-primary)' }}
                >
                  <span style={{ fontWeight: list.filters.stars === String(n) ? 700 : 400 }}>{n} ★</span>
                  <span style={{ height: 8, background: 'var(--color-surface-2)', borderRadius: 4, overflow: 'hidden' }}>
                    <span style={{ display: 'block', height: '100%', width: `${(count / biggest) * 100}%`, minWidth: count ? 4 : 0, background: 'var(--color-primary)', borderRadius: 4 }} />
                  </span>
                  <span style={{ textAlign: 'right', color: 'var(--color-text-secondary)' }}>{count}</span>
                </button>
              );
            })}
          </div>

          <div className="card" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 8 }}>Tags people chose</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {summary.tags.map((t) => (
                <button
                  key={t.tag}
                  onClick={() => list.setFilter('tag', list.filters.tag === t.tag ? 'all' : t.tag)}
                  aria-pressed={list.filters.tag === t.tag}
                  style={{
                    border: `1px solid ${list.filters.tag === t.tag ? 'var(--color-primary)' : 'var(--color-border)'}`,
                    background: list.filters.tag === t.tag ? 'var(--color-primary-light)' : 'var(--color-surface)',
                    borderRadius: 999,
                    padding: '5px 12px',
                    font: 'inherit',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {TAG_LABEL[t.tag] ?? t.label} <strong style={{ fontWeight: 600 }}>{t.count}</strong>
                </button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>The tag list is fixed in the app. Click a tag to filter.</div>
          </div>
        </div>
      )}

      <PageHeader title="Ratings" count={list.count} noun="rating" />

      <FilterBar
        search={list.filters.search}
        onSearchChange={(v) => list.setFilter('search', v)}
        searchPlaceholder="Comment, or passenger name / phone"
        dateFrom={list.filters.dateFrom}
        onDateFromChange={(v) => list.setFilter('dateFrom', v)}
        dateTo={list.filters.dateTo}
        onDateToChange={(v) => list.setFilter('dateTo', v)}
        onReset={list.reset}
        extras={[
          {
            label: 'For',
            value: list.filters.kind,
            onChange: (v) => list.setFilter('kind', v),
            options: [
              { label: 'Rides and deliveries', value: 'all' },
              { label: 'Rides', value: 'ride' },
              { label: 'Deliveries', value: 'delivery' },
            ],
          },
          {
            label: 'Stars',
            value: list.filters.stars,
            onChange: (v) => list.setFilter('stars', v),
            options: [{ label: 'Any', value: 'all' }, ...[5, 4, 3, 2, 1].map((n) => ({ label: `${n} star${n === 1 ? '' : 's'}`, value: String(n) }))],
          },
          {
            label: 'Tag',
            value: list.filters.tag,
            onChange: (v) => list.setFilter('tag', v),
            options: [{ label: 'Any', value: 'all' }, ...Object.entries(TAG_LABEL).map(([value, label]) => ({ label, value }))],
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={list.rows}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        emptyMessage="No ratings match these filters"
        page={list.page}
        totalPages={list.totalPages}
        count={list.count}
        onPageChange={list.setPage}
        onRowClick={setOpen}
      />

      {open?.kind === 'ride' && <RideDetails rideId={open.object_id} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {open?.kind === 'delivery' && <DeliveryDetails deliveryId={open.object_id} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </div>
  );
}
