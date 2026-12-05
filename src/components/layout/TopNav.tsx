import { useLocation } from 'react-router-dom';
import { useDriverStore } from '../../store/useDriverStore';
import { useRideStore } from '../../store/useRideStore';
import { useStreamStore } from '../../store/useStreamStore';
import { allNavItems } from './navConfig';
import { HeaderSlotTarget } from './HeaderSlot';

/**
 * Shell header: the current page's title and subtitle on the left; on the
 * right, any buttons the page supplies, then the live counters that used to
 * fill this whole bar.
 */
export default function TopNav() {
  const { pathname } = useLocation();
  const drivers = useDriverStore((s) => s.drivers);
  const pendingRides = useRideStore((s) => s.pendingRides);
  const rides = useRideStore((s) => s.rides);
  const streams = useStreamStore((s) => s.streams);

  const page = allNavItems.find((i) => i.to === pathname) ?? allNavItems[0];

  const live = [
    { label: 'online', value: drivers.filter((d) => d.status === 'online').length, color: 'var(--color-primary)' },
    { label: 'waiting', value: pendingRides.length, color: 'var(--color-danger)' },
    { label: 'active', value: rides.filter((r) => r.status === 'active').length, color: 'var(--color-warning)' },
    { label: 'live', value: streams.length, color: 'var(--color-accent)' },
  ];

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        padding: '24px 24px 20px',
        flexShrink: 0,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <h1 style={{ margin: 0, fontSize: 34, fontWeight: 400, letterSpacing: '-0.5px', color: 'var(--color-text-primary)' }}>
          {page.label}
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--color-text-secondary)', fontWeight: 300 }}>
          {page.description}
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <HeaderSlotTarget />
        <div
          title="Live counts from the dispatch connection: drivers online, rides waiting, rides in progress, live streams"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            height: 44,
            padding: '0 18px',
            borderRadius: 'var(--border-radius-pill)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          {live.map((item) => (
            <span key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--color-text-secondary)' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: item.color }} />
              <strong style={{ color: 'var(--color-text-primary)', fontWeight: 600 }}>{item.value}</strong>
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
