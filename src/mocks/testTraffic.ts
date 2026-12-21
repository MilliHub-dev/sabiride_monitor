import type { Paginated } from '../api/monitor';
import type { City, Latency, Period, SettingsInput, SimRide, Step, TrafficSettings, TrafficStatus } from '../api/testTraffic';

/** Made-up test traffic for the preview build. */

const settings: TrafficSettings = {
  running: true, rides_per_day: 40, rides_per_week: 250, rides_per_month: 1000, abuja_percent: 60, female_percent: 50,
  start_hour: 6, end_hour: 23, drivers_per_city: 8, passengers_per_city: 25, cancel_percent: 8, no_driver_percent: 5,
  wallet_percent: 40, max_parallel: 3, updated_at: new Date().toISOString(),
};

const NAMES: [string, string][] = [
  ['Musa Bello', 'M'], ['Ngozi Okafor', 'F'], ['Aniekan Udoh', 'M'], ['Ekaette Akpan', 'F'], ['Tunde Adeyemi', 'M'], ['Hauwa Sule', 'F'],
  ['Emeka Nwosu', 'M'], ['Imaobong Etim', 'F'], ['Kufre Essien', 'M'], ['Folake Ojo', 'F'], ['Ibrahim Lawal', 'M'], ['Uduak Inyang', 'F'],
];
const SPOTS: Record<City, string[]> = {
  abuja: ['Wuse Market', 'Garki Area 11', 'Jabi Lake Mall', 'Maitama, Shehu Shagari Way', 'Utako', 'Gwarinpa 3rd Avenue'],
  uyo: ['Ibom Plaza', 'Itam Market', 'Ewet Housing Estate', 'Oron Road', 'Akpan Andem Market', 'Shelter Afrique'],
};
const FULL: [string, string, number][] = [
  ['driver_login', 'Driver logs in', 180], ['pay_daily_fee', 'Pays daily fee', 160], ['driver_connect', 'Driver connects (websocket)', 140], ['location_update', 'Location update', 45],
  ['driver_online', 'Driver goes online', 90], ['passenger_login', 'Passenger logs in', 170], ['passenger_connect', 'Passenger connects (websocket)', 130],
  ['location_update', 'Location update', 40], ['estimate_price', 'Price estimate', 820], ['find_match', 'Start search', 110],
  ['driver_gets_request', 'Request reaches driver', 2400], ['send_offer', 'Driver sends offer', 95], ['passenger_gets_offer', 'Offer reaches passenger', 60],
  ['approve_offer', 'Passenger accepts', 260], ['driver_gets_approval', 'Acceptance reaches driver', 70], ['enroute', 'Driver en route', 210],
  ['location_update', 'Location update', 42], ['location_update', 'Location update', 51], ['arrive', 'Driver arrived', 240], ['start_ride', 'Start ride', 230],
  ['location_update', 'Location update', 38], ['location_update', 'Location update', 47], ['complete_ride', 'Complete ride', 480],
  ['wallet_payment', 'Wallet payment', 310], ['confirm_payment', 'Confirm payment', 150],
];

const jitter = (ms: number, i: number) => Math.round(ms * (0.7 + ((i * 37) % 60) / 100));
const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();

function makeRide(i: number): SimRide {
  const city: City = i % 5 < 3 ? 'abuja' : 'uyo';
  const outcome = i === 0 ? 'running' : i % 13 === 4 ? 'failed' : i % 11 === 3 ? 'no_driver' : i % 9 === 2 ? 'cancelled' : 'completed';
  const payment = outcome === 'completed' ? (i % 5 < 2 ? 'wallet' : 'cash') : '';
  let steps: Step[] = FULL.map(([name, label, ms], k) => ({ name, label, ms: jitter(ms, i + k), ok: true }));
  if (payment !== 'wallet') steps = steps.filter((s) => s.name !== 'wallet_payment');
  if (outcome === 'running') steps = steps.slice(0, 12);
  if (outcome === 'cancelled') steps = [...steps.slice(0, 12), { name: 'reject_offer', label: 'Passenger declines', ms: 240, ok: true }, { name: 'stop_search', label: 'Stop search', ms: 90, ok: true }];
  if (outcome === 'no_driver') steps = [...steps.slice(4, 9), { name: 'stop_search', label: 'Stop search', ms: 85, ok: true }];
  if (outcome === 'failed') steps = [...steps.slice(0, 18), { name: 'start_ride', label: 'Start ride', ms: 260, ok: false, note: 'Driver must be within 50 meters' }];
  const [p, pg] = NAMES[i % NAMES.length];
  const [d, dg] = NAMES[(i + 5) % NAMES.length];
  const spots = SPOTS[city];
  return {
    id: `sim-${i}`, city, planned: outcome === 'failed' || outcome === 'running' ? 'completed' : outcome, outcome, payment,
    fare: outcome === 'completed' ? String(1800 + ((i * 431) % 3200)) + '.00' : null, distance_km: 3 + ((i * 7) % 90) / 10,
    pickup: spots[i % spots.length], destination: spots[(i + 2) % spots.length], ride_id: outcome === 'completed' ? `ride-${i}` : '',
    passenger: { name: p, gender: pg }, driver: outcome === 'no_driver' ? null : { name: d, gender: dg },
    total_ms: outcome === 'running' ? null : steps.reduce((a, s) => a + s.ms, 0),
    error: outcome === 'failed' ? 'start_ride: HTTP 400: Driver must be within 50 meters' : '',
    trigger: i % 7 === 1 ? 'manual' : i % 10 === 6 ? 'agent' : 'schedule',
    started_at: ago(i * 21 + 1), finished_at: outcome === 'running' ? null : ago(i * 21), step_count: steps.length, steps,
  };
}

let rides = Array.from({ length: 34 }, (_, i) => makeRide(i));

function latency(period: Period): Latency {
  const groups = new Map<string, { label: string; ok: number[]; failed: number }>();
  const done = rides.filter((r) => r.outcome !== 'running' && r.outcome !== 'queued');
  for (const r of done)
    for (const s of r.steps ?? []) {
      const g = groups.get(s.name) ?? { label: s.label ?? s.name, ok: [], failed: 0 };
      if (s.ok) g.ok.push(s.ms);
      else g.failed += 1;
      groups.set(s.name, g);
    }
  const pct = (v: number[], p: number) => (v.length ? v[Math.min(v.length - 1, Math.floor(((v.length - 1) * p) / 100))] : null);
  const count = (o: string) => done.filter((r) => r.outcome === o).length;
  return {
    period, city: null,
    steps: [...groups.entries()].map(([step, g]) => {
      const v = [...g.ok].sort((a, b) => a - b);
      return { step, label: g.label, count: v.length, failed: g.failed, p50_ms: pct(v, 50), p95_ms: pct(v, 95), max_ms: v.length ? v[v.length - 1] : null };
    }),
    summary: {
      outcomes: { completed: count('completed'), cancelled: count('cancelled'), no_driver: count('no_driver'), failed: count('failed'), running: 1 },
      cities: { abuja: { completed: 14, failed: 1 }, uyo: { completed: 9, cancelled: 2 } },
      money: {
        wallet: { rides: done.filter((r) => r.payment === 'wallet').length, amount: done.filter((r) => r.payment === 'wallet').reduce((a, r) => a + Number(r.fare), 0).toFixed(2) },
        cash: { rides: done.filter((r) => r.payment === 'cash').length, amount: done.filter((r) => r.payment === 'cash').reduce((a, r) => a + Number(r.fare), 0).toFixed(2) },
      },
      daily_fees: { count: 6, amount: '3000.00' },
      success_rate: Math.round((100 * (done.length - count('failed'))) / Math.max(1, done.length)),
    },
  };
}

const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));

export const testTrafficMock = {
  status: (): Promise<TrafficStatus> =>
    wait({
      running: settings.running, worker_alive: true, address_known: true, heartbeat_at: ago(0.1), last_error: '',
      queued: rides.filter((r) => r.outcome === 'queued').length, in_progress: rides.filter((r) => r.outcome === 'running').length,
      progress: { today: { done: 23, target: settings.rides_per_day }, week: { done: 141, target: settings.rides_per_week }, month: { done: 388, target: settings.rides_per_month } },
      today_target_now: settings.rides_per_day,
      accounts: { abuja: { driver: 8, passenger: 25, women: 17, men: 16 }, uyo: { driver: 8, passenger: 25, women: 16, men: 17 } },
      settings: { ...settings }, cities: ['abuja', 'uyo'],
    }),
  save: (body: SettingsInput) => wait(Object.assign(settings, body, { updated_at: new Date().toISOString() })),
  setRunning: (running: boolean) => wait({ running: (settings.running = running), worker_alive: true }),
  queue: (body: { count: number; city?: City }) => {
    const made = Array.from({ length: body.count }, (_, k) => {
      const r = makeRide(1000 + k);
      return { ...r, id: `sim-new-${Date.now()}-${k}`, city: body.city ?? r.city, outcome: 'running' as const, payment: '' as const, fare: null, ride_id: '', error: '', steps: [], step_count: 0, total_ms: null, finished_at: null, started_at: new Date().toISOString() };
    });
    rides = [...made, ...rides];
    return wait({ rides: made, worker_alive: true });
  },
  rides: (params: Record<string, string | number>): Promise<Paginated<SimRide>> => {
    let list = rides;
    if (params.outcome && params.outcome !== 'all') list = list.filter((r) => r.outcome === params.outcome);
    if (params.city && params.city !== 'all') list = list.filter((r) => r.city === params.city);
    const page = Number(params.page ?? 1);
    const size = 20;
    return wait({
      count: list.length, page, page_size: size, total_pages: Math.max(1, Math.ceil(list.length / size)),
      results: list.slice((page - 1) * size, page * size).map(({ steps, ...r }) => ({ ...r, step_count: steps?.length ?? 0 })),
      facets: {},
    } as unknown as Paginated<SimRide>);
  },
  ride: (id: string) => {
    const r = rides.find((x) => x.id === id)!;
    // New rides "progress" in the preview so the live view can be seen working.
    if (r.outcome === 'running' && id.startsWith('sim-new-')) {
      const next = FULL[r.steps!.length];
      if (next) r.steps = [...r.steps!, { name: next[0], label: next[1], ms: jitter(next[2], r.steps!.length), ok: true }];
      else Object.assign(r, { outcome: 'completed', payment: 'wallet', fare: '2450.00', finished_at: new Date().toISOString(), total_ms: r.steps!.reduce((a, s) => a + s.ms, 0) });
      r.step_count = r.steps!.length;
    }
    return wait({ ...r });
  },
  latency: (period: Period) => wait(latency(period)),
  fill: () => wait({ made: { driver: 0, passenger: 0 } }),
  wipe: () => {
    const n = rides.length;
    rides = [];
    return wait({ accounts: 66, test_rides: n });
  },
};
