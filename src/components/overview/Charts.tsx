import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Width of the chart's box, so the SVG is drawn 1:1 and text is never scaled. */
function useWidth(fallback = 560) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.floor(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Hand-drawn SVG charts for the Overview page. No chart package: the panel
 * needs four simple forms and they are easier to keep on-design by hand.
 *
 * Series colours, in fixed order. Validated together (light surface): CVD and
 * normal-vision separation pass; green and amber sit under 3:1 contrast, so
 * every chart carries a legend and a hover readout rather than relying on
 * colour alone.
 */
export const SERIES = ['#16C46B', '#1F5BFF', '#E8A13A'];
const GRID = '#EEEFF2';
const AXIS_TEXT = '#9CA3AF';

// ---------------------------------------------------------------------------
// Number formatting
// ---------------------------------------------------------------------------

export function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(0)}K`;
  return Math.round(n).toLocaleString('en-NG');
}

export const naira = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `₦${Math.round(Number(n)).toLocaleString('en-NG')}`;

export const nairaCompact = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : `₦${compact(Number(n))}`;

/** Nice axis: 4-5 clean ticks (0 / 1M / 2M …), never 1.3M or 3.8M. */
function niceTicks(rawMax: number): number[] {
  const target = rawMax > 0 ? rawMax / 4 : 1;
  const exp = Math.pow(10, Math.floor(Math.log10(target)));
  const f = target / exp;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
  const top = Math.max(step, Math.ceil(rawMax / step) * step);
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  return ticks;
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div style={{ display: 'flex', columnGap: 18, rowGap: 6, flexWrap: 'wrap' }}>
      {items.map((i) => (
        <span key={i.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--color-text-primary)' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

function Tooltip({ x, y, children }: { x: number | string; y: number; children: ReactNode }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: 'translate(-50%, calc(-100% - 10px))',
        background: '#111',
        color: '#fff',
        borderRadius: 10,
        padding: '8px 11px',
        fontSize: 12,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        zIndex: 5,
        boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
      }}
    >
      {children}
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: color, marginRight: 6 }} />;
}

/** Column path: 4px rounded data-end, square at the baseline. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  if (h <= 0) return '';
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

// ---------------------------------------------------------------------------
// Grouped columns (Money in & out)
// ---------------------------------------------------------------------------

interface GroupedColumnsProps {
  labels: string[];
  series: { name: string; values: number[] }[];
  format: (n: number) => string;
  height?: number;
}

export function GroupedColumns({ labels, series, format, height = 230 }: GroupedColumnsProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const padL = 4, padR = 46, padT = 10, padB = 28;
  const plotW = W - padL - padR;
  const plotH = height - padT - padB;
  const ticks = niceTicks(Math.max(0, ...series.flatMap((s) => s.values)));
  const max = ticks[ticks.length - 1];
  const band = plotW / Math.max(labels.length, 1);
  const barW = Math.min(20, (band * 0.6) / series.length);
  const gap = 2;
  const groupW = barW * series.length + gap * (series.length - 1);
  const y = (v: number) => padT + plotH - (v / max) * plotH;

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} style={{ display: 'block' }} role="img" aria-label={`${series.map((s) => s.name).join(' and ')} by month`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={padL + plotW} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
            <text x={W - 4} y={y(t) + 4} textAnchor="end" fontSize={12} fill={AXIS_TEXT}>
              {format(t)}
            </text>
          </g>
        ))}
        {labels.map((label, i) => {
          const gx = padL + band * i + (band - groupW) / 2;
          return (
            <g key={label + i}>
              {series.map((s, si) => {
                const v = s.values[i] ?? 0;
                const h = (v / max) * plotH;
                return (
                  <path
                    key={s.name}
                    d={columnPath(gx + si * (barW + gap), padT + plotH - h, barW, h)}
                    fill={SERIES[si]}
                    opacity={hover === null || hover === i ? 1 : 0.35}
                  />
                );
              })}
              <text x={padL + band * i + band / 2} y={height - 8} textAnchor="middle" fontSize={13} fill={AXIS_TEXT}>
                {label}
              </text>
              {/* Hit target: the whole band, not just the thin bars. */}
              <rect
                x={padL + band * i}
                y={padT}
                width={band}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tooltip x={`${((padL + band * hover + band / 2) / W) * 100}%`} y={20}>
          <div style={{ fontWeight: 600, marginBottom: 2 }}>{labels[hover]}</div>
          {series.map((s, si) => (
            <div key={s.name}>
              <Swatch color={SERIES[si]} />
              {s.name}: {format(s.values[hover] ?? 0)}
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Multi-line chart (Growth)
// ---------------------------------------------------------------------------

interface LineChartProps {
  labels: string[];
  series: { name: string; points: number[] }[];
  height?: number;
}

export function LineChart({ labels, series, height = 230 }: LineChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth();
  const padL = 44, padR = 16, padT = 14, padB = 28;
  const plotW = W - padL - padR;
  const plotH = height - padT - padB;
  const ticks = niceTicks(Math.max(0, ...series.flatMap((s) => s.points)));
  const max = ticks[ticks.length - 1];
  const step = plotW / Math.max(labels.length - 1, 1);
  const x = (i: number) => padL + i * step;
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  // Thin out month labels on narrow charts so they never collide.
  const labelEvery = Math.max(1, Math.ceil((labels.length * 44) / plotW));

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} style={{ display: 'block' }} role="img" aria-label={`${series.map((s) => s.name).join(', ')} per month`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill={AXIS_TEXT}>
              {compact(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          i % labelEvery === 0 || i === labels.length - 1 ? (
            <text key={l + i} x={x(i)} y={height - 8} textAnchor="middle" fontSize={12} fill={AXIS_TEXT}>
              {l.split(' ')[0]}
            </text>
          ) : null,
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + plotH} stroke="#D6D8DD" strokeWidth={1} />}
        {series.map((s, si) => (
          <g key={s.name}>
            <polyline
              points={s.points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
              fill="none"
              stroke={SERIES[si]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {s.points.map((v, i) =>
              hover === i || i === s.points.length - 1 ? (
                <circle key={i} cx={x(i)} cy={y(v)} r={4.5} fill={SERIES[si]} stroke="#fff" strokeWidth={2} />
              ) : null,
            )}
          </g>
        ))}
        {labels.map((_, i) => (
          <rect
            key={i}
            x={x(i) - step / 2}
            y={padT}
            width={step}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>
      {hover !== null && (
        <Tooltip x={`${(x(hover) / W) * 100}%`} y={20}>
          <div style={{ fontWeight: 600, marginBottom: 2 }}>{labels[hover]}</div>
          {series.map((s, si) => (
            <div key={s.name}>
              <Swatch color={SERIES[si]} />
              {s.name}: {(s.points[hover] ?? 0).toLocaleString()}
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vertical pill columns (Rides by type) - one series, value on the cap
// ---------------------------------------------------------------------------

export function PillColumns({ items, height = 190 }: { items: { label: string; value: number }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, height, alignItems: 'stretch' }}>
      {items.map((item, i) => {
        const pct = (item.value / max) * 100;
        return (
          <div
            key={item.label}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, minWidth: 0 }}
            title={`${item.label}: ${item.value.toLocaleString()}`}
          >
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>{compact(item.value)}</span>
            <div style={{ flex: 1, width: 24, borderRadius: 999, background: 'var(--color-surface-2)', position: 'relative', overflow: 'hidden' }}>
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: `${Math.max(pct, item.value ? 6 : 0)}%`,
                  borderRadius: 999,
                  background: SERIES[1],
                  opacity: hover === null || hover === i ? 1 : 0.4,
                  transition: 'opacity 0.15s',
                }}
              />
            </div>
            <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', textTransform: 'capitalize', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Half-ring meter (Ride completion) - one ratio against its whole
// ---------------------------------------------------------------------------

export function HalfRing({ value, label }: { value: number | null; label: string }) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  const R = 80, cx = 100, cy = 96, stroke = 22;
  const len = Math.PI * R;
  return (
    <svg viewBox="0 0 200 110" width="100%" style={{ maxWidth: 260 }} role="img" aria-label={`${label}: ${value === null ? 'no data' : `${pct}%`}`}>
      <path d={`M${cx - R},${cy} A${R},${R} 0 0 1 ${cx + R},${cy}`} fill="none" stroke="var(--color-surface-2)" strokeWidth={stroke} strokeLinecap="round" />
      <path
        d={`M${cx - R},${cy} A${R},${R} 0 0 1 ${cx + R},${cy}`}
        fill="none"
        stroke={SERIES[1]}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * len} ${len}`}
      />
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize={26} fontWeight={500} fill="#111">
        {value === null ? '—' : `${pct}%`}
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Meter bar (share of a whole), striped like the design's stock bar
// ---------------------------------------------------------------------------

export function MeterBar({ value, max, color = SERIES[1] }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ height: 52, borderRadius: 12, background: 'var(--color-surface-2)', overflow: 'hidden' }} title={`${value.toLocaleString()} of ${max.toLocaleString()}`}>
      <div
        style={{
          width: `${pct}%`,
          height: '100%',
          borderRadius: 12,
          background: `repeating-linear-gradient(135deg, ${color} 0 6px, ${color}D9 6px 9px)`,
          transition: 'width 0.4s ease',
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tall segmented bar (Payments: confirmed vs not yet confirmed)
// ---------------------------------------------------------------------------

export function SegmentedBar({ parts }: { parts: { label: string; value: number; color: string; textColor?: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div style={{ display: 'flex', gap: 2, height: 28 }}>
        {parts.map((p) =>
          p.value > 0 ? (
            <div
              key={p.label}
              title={`${p.label}: ${naira(p.value)} (${total ? Math.round((p.value / total) * 100) : 0}%)`}
              style={{
                flex: p.value,
                background: p.color,
                borderRadius: 4,
                color: p.textColor ?? '#fff',
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                paddingLeft: 8,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
            >
              {total && p.value / total > 0.14 ? `${Math.round((p.value / total) * 100)}%` : ''}
            </div>
          ) : null,
        )}
        {total === 0 && <div style={{ flex: 1, background: 'var(--color-surface-2)', borderRadius: 4 }} />}
      </div>
      <div style={{ marginTop: 10 }}>
        <Legend items={parts.map((p) => ({ label: p.label, color: p.color }))} />
      </div>
    </div>
  );
}
