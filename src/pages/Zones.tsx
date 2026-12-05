import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, NavigationControl, Source, type MapMouseEvent, type MapRef } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { errorMessage } from '../api/access';
import { naira } from '../api/money';
import { ZONE_TRIGGER, ZONE_TYPE, createZone, getZones, updateZone, type LngLat, type Zone, type ZoneTrigger, type ZoneType } from '../api/pricing';
import { HeaderActions } from '../components/layout/HeaderSlot';
import { Button, Chip, Field, inputStyle } from '../components/ui/Kit';
import { PERM, useCan } from '../hooks/useCan';
import { toast } from '../store/useToastStore';
import { Card, Notice, NumInput, ReadOnlyNote, Toggle, grid, str, toNum } from './pricing/shared';

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN ?? '';
const LAGOS: LngLat = [3.3792, 6.5244];

interface Draft {
  id: string | null;
  name: string;
  zone_type: ZoneType;
  trigger: ZoneTrigger;
  multiplier: string;
  fixed_surcharge: string;
  priority: string;
  is_active: boolean;
  points: LngLat[];
}

const blank = (): Draft => ({ id: null, name: '', zone_type: 'prime', trigger: 'pickup', multiplier: '1.2', fixed_surcharge: '0', priority: '1', is_active: true, points: [] });
const toDraft = (z: Zone): Draft => ({ id: z.id, name: z.name, zone_type: z.zone_type, trigger: z.trigger, multiplier: str(z.multiplier), fixed_surcharge: str(z.fixed_surcharge), priority: str(z.priority), is_active: z.is_active, points: z.points.map((p) => [p[0], p[1]] as LngLat) });

const ring = (pts: LngLat[]) => [...pts, pts[0]];

function crosses(points: LngLat[]) {
  const n = points.length;
  const o = (a: LngLat, b: LngLat, c: LngLat) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const [a, b, c, d] = [points[i], points[(i + 1) % n], points[j], points[(j + 1) % n]];
      const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b);
      if (o1 !== o2 && o3 !== o4 && o1 && o2 && o3 && o4) return true;
    }
  return false;
}

function bounds(zones: Zone[]): [[number, number], [number, number]] | null {
  const pts = zones.flatMap((z) => z.points);
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
}

export default function Zones() {
  const can = useCan();
  const canManage = can(PERM.pricingManage);
  const [zones, setZones] = useState<Zone[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const mapRef = useRef<MapRef>(null);

  const load = useCallback(() => {
    getZones()
      .then((r) => setZones(r.results))
      .catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(load, [load]);

  const editing = draft !== null && canManage;
  const selected = draft?.id ? zones?.find((z) => z.id === draft.id) ?? null : null;

  const others = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: (zones ?? [])
        .filter((z) => z.id !== draft?.id && z.points.length >= 3)
        .map((z) => ({ type: 'Feature' as const, properties: { id: z.id, name: z.name, active: z.is_active ? 1 : 0 }, geometry: { type: 'Polygon' as const, coordinates: [ring(z.points)] } })),
    }),
    [zones, draft?.id],
  );
  const shape = useMemo(() => {
    const pts = draft?.points ?? [];
    if (pts.length >= 3) return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [ring(pts)] } };
    if (pts.length === 2) return { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: pts } };
    return null;
  }, [draft?.points]);

  const setPoints = (fn: (p: LngLat[]) => LngLat[]) => setDraft((d) => (d ? { ...d, points: fn(d.points) } : d));

  const onMapClick = (e: MapMouseEvent) => {
    if (editing) {
      // On a saved zone a stray click shouldn't bolt a corner onto its edge;
      // corners are added with the small dots between them instead.
      if (draft?.id && draft.points.length >= 3) return;
      setPoints((p) => [...p, [+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)]]);
      return;
    }
    const id = (e.features?.[0] as { properties?: { id?: string } } | undefined)?.properties?.id;
    const z = id && zones?.find((x) => x.id === id);
    if (z) setDraft(toDraft(z));
  };

  const open = (z: Zone) => {
    setDraft(toDraft(z));
    const b = bounds([z]);
    if (b) mapRef.current?.fitBounds(b, { padding: 80, duration: 600 });
  };

  const m = draft ? toNum(draft.multiplier) : NaN;
  const extra = draft ? toNum(draft.fixed_surcharge || '0') : NaN;
  const pts = draft?.points ?? [];
  const folded = pts.length >= 4 && crosses(pts);
  const formOk = !!draft && draft.name.trim() !== '' && m >= 0.5 && m <= 10 && extra >= 0 && Number.isFinite(toNum(draft.priority)) && pts.length >= 3 && !folded;

  const save = async () => {
    if (!draft) return;
    const body: Partial<Zone> = { name: draft.name.trim(), zone_type: draft.zone_type, trigger: draft.trigger, multiplier: m, fixed_surcharge: extra, priority: toNum(draft.priority), is_active: draft.is_active, points: draft.points };
    setBusy(true);
    try {
      const z = draft.id ? await updateZone(draft.id, body) : await createZone(body);
      toast.success(draft.id ? 'Zone saved. New trips use it straight away.' : 'Zone created. New trips use it straight away.');
      setDraft(toDraft(z));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (z: Zone) => {
    if (z.is_active && !window.confirm(`Switch off "${z.name}"? Trips there go back to normal prices.`)) return;
    try {
      const next = await updateZone(z.id, { is_active: !z.is_active });
      toast.success(next.is_active ? 'Zone switched on.' : 'Zone switched off.');
      if (draft?.id === z.id) setDraft(toDraft(next));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const fit = bounds(zones ?? []);

  return (
    <div style={{ padding: 24 }}>
      {canManage && !draft && (
        <HeaderActions>
          <Button tone="green" onClick={() => setDraft(blank())}>
            New zone
          </Button>
        </HeaderActions>
      )}
      {!canManage && <ReadOnlyNote />}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(420px, 1.6fr) minmax(320px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden', height: 640, position: 'relative' }}>
          {!TOKEN ? (
            <div style={{ padding: 24 }}>
              <Notice tone="warn">The map needs a Mapbox key (VITE_MAPBOX_TOKEN). Zones can still be switched on and off from the list.</Notice>
            </div>
          ) : zones === null ? (
            <div className="skeleton" style={{ height: '100%' }} />
          ) : (
            <Map
              ref={mapRef}
              mapboxAccessToken={TOKEN}
              initialViewState={fit ? { bounds: fit, fitBoundsOptions: { padding: 60 } } : { longitude: LAGOS[0], latitude: LAGOS[1], zoom: 11 }}
              mapStyle="mapbox://styles/mapbox/streets-v12"
              style={{ width: '100%', height: '100%' }}
              cursor={editing ? 'crosshair' : 'grab'}
              interactiveLayerIds={editing ? [] : ['zone-fill']}
              onClick={onMapClick}
              doubleClickZoom={!editing}
            >
              <NavigationControl position="top-right" />
              <Source id="zones" type="geojson" data={others}>
                <Layer id="zone-fill" type="fill" paint={{ 'fill-color': ['case', ['==', ['get', 'active'], 1], '#16A34A', '#98A2B3'], 'fill-opacity': draft ? 0.08 : 0.2 }} />
                <Layer id="zone-line" type="line" paint={{ 'line-color': ['case', ['==', ['get', 'active'], 1], '#15803D', '#667085'], 'line-width': 1.5, 'line-dasharray': [2, 1] }} />
                <Layer id="zone-name" type="symbol" layout={{ 'text-field': ['get', 'name'], 'text-size': 12 }} paint={{ 'text-color': '#1D2939', 'text-halo-color': '#fff', 'text-halo-width': 1.5 }} />
              </Source>
              {shape && (
                <Source id="draft" type="geojson" data={shape}>
                  {shape.geometry.type === 'Polygon' && <Layer id="draft-fill" type="fill" paint={{ 'fill-color': folded ? '#D92D20' : '#16A34A', 'fill-opacity': 0.25 }} />}
                  <Layer id="draft-line" type="line" paint={{ 'line-color': folded ? '#B42318' : '#0E7A36', 'line-width': 2.5 }} />
                </Source>
              )}
              {editing &&
                pts.length >= 3 &&
                pts.map((p, i) => {
                  const q = pts[(i + 1) % pts.length];
                  return (
                    <Marker key={`mid-${i}`} longitude={(p[0] + q[0]) / 2} latitude={(p[1] + q[1]) / 2} onClick={(e) => { e.originalEvent.stopPropagation(); setPoints((list) => [...list.slice(0, i + 1), [+((p[0] + q[0]) / 2).toFixed(6), +((p[1] + q[1]) / 2).toFixed(6)], ...list.slice(i + 1)]); }}>
                      <div title="Add a corner here" style={{ width: 10, height: 10, borderRadius: 5, background: '#fff', border: '2px solid #0E7A36', opacity: 0.7, cursor: 'copy' }} />
                    </Marker>
                  );
                })}
              {editing &&
                pts.map((p, i) => (
                  <Marker
                    key={`pt-${i}`}
                    longitude={p[0]}
                    latitude={p[1]}
                    draggable
                    onDrag={(e) => setPoints((list) => list.map((x, j) => (j === i ? [+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)] : x)))}
                    onClick={(e) => e.originalEvent.stopPropagation()}
                  >
                    <div
                      title="Drag to move. Double-click to remove."
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setPoints((list) => list.filter((_, j) => j !== i));
                      }}
                      style={{ width: 16, height: 16, borderRadius: 8, background: i === 0 ? '#0E7A36' : '#fff', border: '3px solid #0E7A36', cursor: 'move', boxShadow: '0 1px 3px rgba(0,0,0,.3)' }}
                    />
                  </Marker>
                ))}
            </Map>
          )}
          {editing && TOKEN && (
            <div style={{ position: 'absolute', left: 12, bottom: 12, right: 60, background: 'rgba(255,255,255,.95)', borderRadius: 12, padding: '8px 12px', fontSize: 13, boxShadow: '0 2px 8px rgba(0,0,0,.12)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 200 }}>
                {pts.length < 3 ? `Click the map to place the corners (${pts.length} of at least 3).` : `Drag corners to adjust. Click a small dot to add a corner, double-click a corner to remove it.${draft?.id ? '' : ' Clicking the map adds a corner at the end.'}`}
              </span>
              <Button small tone="light" disabled={!pts.length} onClick={() => setPoints((p) => p.slice(0, -1))}>
                Undo corner
              </Button>
              <Button small tone="light" disabled={!pts.length} onClick={() => window.confirm('Remove every corner and start again?') && setPoints(() => [])}>
                Start again
              </Button>
            </div>
          )}
        </div>

        <div>
          {draft ? (
            <Card
              title={draft.id ? (canManage ? `Edit: ${selected?.name ?? draft.name}` : draft.name) : 'New zone'}
              right={
                <Button small tone="light" onClick={() => setDraft(null)}>
                  {canManage ? 'Close' : 'Back'}
                </Button>
              }
            >
              <Field label="Name">
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} style={inputStyle} maxLength={150} disabled={!canManage} />
              </Field>
              <div style={grid(150)}>
                <Field label="Kind of place">
                  <select value={draft.zone_type} onChange={(e) => setDraft({ ...draft, zone_type: e.target.value as ZoneType })} style={inputStyle} disabled={!canManage}>
                    {Object.entries(ZONE_TYPE).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Applies when">
                  <select value={draft.trigger} onChange={(e) => setDraft({ ...draft, trigger: e.target.value as ZoneTrigger })} style={inputStyle} disabled={!canManage}>
                    {Object.entries(ZONE_TRIGGER).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Price multiplier" hint="1.25 = 25% more (0.5 to 10)">
                  <NumInput value={draft.multiplier} onChange={(v) => setDraft({ ...draft, multiplier: v })} disabled={!canManage} />
                </Field>
                <Field label="Flat extra charge" hint="e.g. an airport toll">
                  <NumInput value={draft.fixed_surcharge} onChange={(v) => setDraft({ ...draft, fixed_surcharge: v })} prefix="₦" disabled={!canManage} />
                </Field>
                <Field label="Priority" hint="Wins where zones overlap">
                  <NumInput value={draft.priority} onChange={(v) => setDraft({ ...draft, priority: v })} disabled={!canManage} />
                </Field>
              </div>
              <Toggle checked={draft.is_active} onChange={(v) => setDraft({ ...draft, is_active: v })} label="Switched on" disabled={!canManage} />
              {Number.isFinite(m) && Number.isFinite(extra) && (
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 12 }}>
                  A trip priced at {naira(3000)} becomes about {naira(Math.round(3000 * m + extra))} here, before the ride type and service fee.
                </div>
              )}
              {pts.length < 3 && canManage && <Notice>Click on the map to draw the zone's edge.</Notice>}
              {folded && <Notice tone="danger">The edges cross each other. Drag the corners so the shape doesn't fold over itself.</Notice>}
              {canManage && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  {selected && (
                    <Button tone="light" disabled={busy} onClick={() => setDraft(toDraft(selected))}>
                      Undo changes
                    </Button>
                  )}
                  <Button tone="green" disabled={!formOk || busy} onClick={save}>
                    {draft.id ? 'Save zone' : 'Create zone'}
                  </Button>
                </div>
              )}
            </Card>
          ) : null}
          <Card title="Pricing zones" note="Trips that start or end in a zone cost more. Switched-off zones are kept but don't change prices.">
            {zones === null ? (
              <div className="skeleton" style={{ height: 160, borderRadius: 12 }} />
            ) : zones.length === 0 ? (
              <div style={{ fontSize: 14, color: 'var(--color-text-muted)' }}>No zones yet.</div>
            ) : (
              zones.map((z) => (
                <div key={z.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: '1px solid var(--color-border)', background: draft?.id === z.id ? 'var(--color-surface-2)' : undefined }}>
                  <button onClick={() => open(z)} style={{ flex: 1, minWidth: 0, textAlign: 'left', border: 'none', background: 'none', padding: '0 4px', font: 'inherit', cursor: 'pointer', color: 'inherit' }}>
                    <div style={{ fontWeight: 500, fontSize: 14 }}>{z.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {ZONE_TYPE[z.zone_type]} · {z.multiplier}×{z.fixed_surcharge ? ` + ${naira(z.fixed_surcharge)}` : ''} · priority {z.priority}
                    </div>
                  </button>
                  <Chip tone={z.is_active ? 'green' : 'grey'}>{z.is_active ? 'On' : 'Off'}</Chip>
                  {canManage && (
                    <Button small tone="light" onClick={() => toggle(z)}>
                      {z.is_active ? 'Switch off' : 'Switch on'}
                    </Button>
                  )}
                </div>
              ))
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
