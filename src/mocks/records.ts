import type { MonitorRide, Paginated, Person } from '../api/monitor';
import type { CancelResult, DeliveryDetail, DeliveryPage, DeliveryStatus, RatingPage, RatingRow, RideDetail } from '../api/records';
import { mockApi } from './access';

/** In-memory rides, deliveries and ratings for VITE_USE_MOCK_DATA=true. Example people only. */

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (message: string) => Promise.reject({ response: { data: { message } } });

const rights = async () => {
  const me = await mockApi.me();
  const has = (k: string) => !!me.isSuperuser || !!me.permissions?.includes(k);
  return { manage: has('rides.manage'), money: has('finance.view') };
};

const STATES = ['Lagos', 'Lagos', 'FCT', 'Oyo', 'Rivers', 'Kano'];
const mkPerson = (id: string, first: string, i: number): Person => ({
  id,
  first_name: first,
  last_name: 'Example',
  full_name: `${first} Example`,
  email: `${first.toLowerCase()}@example.com`,
  phone_number: `0803${String(1000000 + i * 734521).slice(0, 7)}`,
  state: STATES[i % STATES.length],
  country: 'Nigeria',
  date_joined: ago(2000 - i * 50),
});

const PASSENGERS = ['Ada', 'Bayo', 'Chioma', 'Dayo', 'Efe', 'Funmi', 'Gbenga', 'Hauwa'].map((n, i) => ({ ...mkPerson(`u-p${i}`, n, i), passenger_id: `p${i}` }));
const DRIVERS = ['Musa', 'Kunle', 'Sade', 'Halima', 'Zainab'].map((n, i) => ({
  ...mkPerson(`u-d${i}`, n, i + 3),
  driver_id: `d${i + 1}`,
  car: ['Silver Toyota Corolla', 'Black Honda Accord', 'Red Kia Rio', 'White Toyota Camry', 'Blue Hyundai Elantra'][i],
  plate: ['LND-482AA', 'ABJ-221KL', 'KJA-903BC', 'GWA-114XY', 'EKY-555QP'][i],
}));
const PICKUPS = ['Yaba Bus Stop', 'Ikeja City Mall', 'Wuse Market', 'Bodija Estate', 'GRA Phase 2', 'Lekki Phase 1'];
const DROPS = ['Victoria Island', 'Allen Avenue', 'Maitama', 'Dugbe', 'Trans Amadi', 'Ajah'];
const SERVICES = ['standard', 'standard', 'shared', 'group', 'luxury'];
const STATUSES = ['active', 'matched', 'complete', 'complete', 'cancel', 'complete', 'matched'];

const rides: RideDetail[] = Array.from({ length: 34 }, (_, i) => {
  const status = STATUSES[i % STATUSES.length];
  const service = SERVICES[i % SERVICES.length];
  const host = PASSENGERS[i % PASSENGERS.length];
  const driver = status === 'active' ? null : DRIVERS[i % DRIVERS.length];
  const riders = service === 'shared' || service === 'group' ? 2 + (i % 2) : 1;
  const done = status === 'complete';
  return {
    id: `7f3c${String(i).padStart(4, '0')}-1b2a-4c5d-9e8f-${(0xa1b2c3d40000 + i * 7919).toString(16)}`,
    status,
    service_type: service,
    option: i % 6 === 0 ? 'schedule' : 'instant',
    schedule_on: i % 6 === 0 ? ago(-5) : null,
    created_at: ago(i * 3.2 + 0.2),
    updated_at: ago(i * 3.2),
    invite_code: riders > 1 ? `SB${1000 + i}` : null,
    driver,
    host,
    participants: Array.from({ length: riders }, (_, k) => {
      const p = PASSENGERS[(i + k) % PASSENGERS.length];
      const fare = 1800 + ((i * 370 + k * 450) % 3200);
      const discount = i % 4 === 0 ? 300 : 0;
      return {
        id: `rp${i}-${k}`,
        passenger: p,
        is_host: k === 0,
        progress: done ? 'completed' : status === 'cancel' ? 'cancelled' : status === 'matched' ? (k ? 'created' : 'en_route') : 'created',
        pickup: PICKUPS[(i + k) % PICKUPS.length],
        destination: DROPS[(i + k * 2) % DROPS.length],
        start_on: done || status === 'matched' ? ago(i * 3.2) : null,
        end_on: done || status === 'cancel' ? ago(i * 3.2 - 0.4) : null,
        minutes: done ? 14 + ((i * 7 + k * 5) % 30) : null,
        payment: status === 'active' ? null : { status: done ? 'confirmed' : status === 'cancel' ? 'cancelled' : 'pending', charged: fare - discount, fare, discount },
      };
    }),
    ratings: done && i % 3 !== 1 ? [{ stars: 3 + (i % 3), tags: i % 2 ? ['polite', 'safe'] : ['on_time'], comment: i % 2 ? 'Smooth ride, thank you.' : '', by: host.full_name, created_at: ago(i * 3.2 - 1) }] : [],
    money_hidden: false,
    can_cancel: true,
  };
});

const DSTATUS: DeliveryStatus[] = ['PENDING', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'DELIVERED', 'CANCELLED', 'PICKED_UP', 'DELIVERED'];
const RECIPIENTS = ['Ngozi', 'Tunde', 'Amaka', 'Yusuf', 'Kemi', 'Obinna'];
const deliveries: DeliveryDetail[] = Array.from({ length: 22 }, (_, i) => {
  const status = DSTATUS[i % DSTATUS.length];
  const sender = PASSENGERS[(i + 2) % PASSENGERS.length];
  const driver = status === 'PENDING' ? null : DRIVERS[(i + 1) % DRIVERS.length];
  const fare = 1500 + ((i * 410) % 2500);
  const delivered = status === 'DELIVERED';
  return {
    id: `d5e1${String(i).padStart(4, '0')}-77aa-4bcd-8e9f-${(0xb1c2d3e40000 + i * 6007).toString(16)}`,
    status,
    sender,
    recipient: { name: `${RECIPIENTS[i % RECIPIENTS.length]} Example`, phone: `0812${String(2000000 + i * 91357).slice(0, 7)}`, email: i % 3 ? null : `${RECIPIENTS[i % RECIPIENTS.length].toLowerCase()}@example.com` },
    confirmation_code: String(4000 + ((i * 937) % 5999)),
    driver,
    pickup: PICKUPS[i % PICKUPS.length],
    destination: DROPS[(i + 3) % DROPS.length],
    packages: [{ type: ['PARCEL', 'DOCUMENT', 'FRAGILE'][i % 3], status: delivered ? 'DELIVERED' : 'PENDING', weight: i % 3 === 1 ? null : 1 + (i % 5) * 0.5, dimensions: i % 2 ? '30x20x10 cm' : '', description: ['Shoes', 'Signed contract', 'Glass vase', 'Phone charger'][i % 4], cancel_reason: '' }],
    notes: i % 5 === 0 ? 'Call recipient on arrival.' : '',
    proof_url: null,
    minutes: delivered ? 25 + (i % 20) : null,
    estimated_arrival: delivered ? null : ago(-1),
    started_at: status === 'PENDING' ? null : ago(i * 4 + 1),
    ended_at: delivered || status === 'CANCELLED' ? ago(i * 4) : null,
    created_at: ago(i * 4 + 1.5),
    updated_at: ago(i * 4),
    payment: { status: delivered ? 'confirmed' : status === 'CANCELLED' ? 'cancelled' : 'pending', charged: fare, fare, discount: 0 },
    ratings: delivered && i % 2 ? [{ stars: 4 + (i % 2), tags: ['on_time', 'friendly'], comment: 'Arrived quickly.', by: sender.full_name, created_at: ago(i * 4 - 1) }] : [],
    money_hidden: false,
    can_change: true,
  };
});

const COMMENTS = ['', 'Very polite driver.', 'Car was not clean.', 'Arrived late but friendly.', 'Excellent!', 'Drove too fast.', ''];
const TAGS = [['polite', 'safe'], ['on_time'], [], ['friendly', 'respectful'], ['clean', 'polite', 'on_time'], [], ['safe']];
const ratings: RatingRow[] = Array.from({ length: 41 }, (_, i) => ({
  id: `rt${i}`,
  kind: i % 4 === 3 ? 'delivery' : 'ride',
  object_id: i % 4 === 3 ? deliveries[i % deliveries.length].id : rides[i % rides.length].id,
  stars: [5, 4, 2, 4, 5, 1, 3][i % 7],
  tags: TAGS[i % TAGS.length],
  comment: COMMENTS[i % COMMENTS.length],
  passenger: PASSENGERS[i % PASSENGERS.length],
  driver: DRIVERS[i % DRIVERS.length],
  created_at: ago(i * 5 + 2),
}));

const page = <T>(rows: T[], params: Record<string, unknown>): Paginated<T> => {
  const size = 25;
  const p = Number(params.page ?? 1);
  return { count: rows.length, page: p, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), results: rows.slice((p - 1) * size, p * size) };
};
const inRange = (iso: string | null, params: Record<string, unknown>) => {
  if (!iso) return true;
  const d = iso.slice(0, 10);
  if (params.date_from && d < String(params.date_from)) return false;
  if (params.date_to && d > String(params.date_to)) return false;
  return true;
};
const text = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' ').toLowerCase();

function rideFor(r: RideDetail, money: boolean, manage: boolean): RideDetail {
  return {
    ...r,
    money_hidden: !money,
    can_cancel: manage && !['cancel', 'complete'].includes(r.status),
    participants: r.participants.map((p) => ({ ...p, payment: p.payment && (money ? p.payment : { status: p.payment.status }) })),
  };
}
function deliveryFor(d: DeliveryDetail, money: boolean, manage: boolean): DeliveryDetail {
  return { ...d, money_hidden: !money, can_change: manage && !['DELIVERED', 'CANCELLED'].includes(d.status), payment: d.payment && (money ? d.payment : { status: d.payment.status }) };
}

function filterRides(params: Record<string, unknown>) {
  const q = String(params.search ?? '').toLowerCase();
  return rides.filter(
    (r) =>
      (!params.status || r.status === params.status) &&
      (!params.service_type || r.service_type === params.service_type) &&
      (!params.state || r.host?.state === params.state) &&
      (!q || text(r.host?.full_name, r.host?.phone_number, r.driver?.full_name, r.driver?.phone_number).includes(q)) &&
      inRange(r.created_at, params),
  );
}
function filterDeliveries(params: Record<string, unknown>) {
  const q = String(params.search ?? '').toLowerCase();
  return deliveries.filter(
    (d) =>
      (!params.status || (params.status === 'open' ? !['DELIVERED', 'CANCELLED'].includes(d.status) : d.status === params.status)) &&
      (!params.state || d.sender?.state === params.state) &&
      (!q || text(d.sender?.full_name, d.sender?.phone_number, d.recipient.name, d.recipient.phone, d.driver?.full_name, d.driver?.phone_number).includes(q)) &&
      inRange(d.created_at, params),
  );
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const recordsMock = {
  listRides(params: Record<string, unknown>) {
    const rows: MonitorRide[] = filterRides(params).map((r) => ({
      id: r.id,
      status: r.status,
      service_type: r.service_type,
      option: r.option,
      participant_count: r.participants.length,
      created_at: r.created_at,
      passenger: r.host,
      driver: r.driver,
    }));
    return wait({ data: { ...page(rows, params), facets: { states: [...new Set(rides.map((r) => r.host?.state).filter(Boolean) as string[])].sort() } } });
  },
  async ride(id: string) {
    const r = rides.find((x) => x.id === id);
    if (!r) return fail('Ride not found.');
    const { money, manage } = await rights();
    return wait(rideFor(r, money, manage));
  },
  async cancel(ids: string[], reason: string): Promise<CancelResult> {
    if (!(await rights()).manage) return fail('Your role does not allow this.');
    if (reason.trim().length < 3) return fail('Please give a reason for cancelling.');
    let cancelled = 0;
    let skipped = 0;
    for (const id of ids) {
      const r = rides.find((x) => x.id === id);
      if (!r) continue;
      if (['cancel', 'complete'].includes(r.status)) {
        skipped++;
        continue;
      }
      r.status = 'cancel';
      r.participants.forEach((p) => {
        if (!['completed', 'cancelled'].includes(p.progress)) p.progress = 'cancelled';
        if (p.payment) p.payment.status = 'cancelled';
      });
      cancelled++;
    }
    return wait({ cancelled, skipped, failed: [], not_found: 0 });
  },
  async deliveries(params: Record<string, unknown>): Promise<DeliveryPage> {
    const rows = filterDeliveries(params).map((d) => ({
      id: d.id,
      status: d.status,
      sender: d.sender,
      recipient_name: d.recipient.name,
      recipient_phone: d.recipient.phone,
      driver: d.driver,
      pickup: d.pickup,
      destination: d.destination,
      created_at: d.created_at,
      ended_at: d.ended_at,
    }));
    const counts = Object.fromEntries((['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'] as DeliveryStatus[]).map((s) => [s, deliveries.filter((d) => d.status === s).length])) as Record<DeliveryStatus, number>;
    return wait({ ...page(rows, params), facets: { states: [...new Set(deliveries.map((d) => d.sender?.state).filter(Boolean) as string[])].sort(), counts } });
  },
  async delivery(id: string) {
    const d = deliveries.find((x) => x.id === id);
    if (!d) return fail('Delivery not found.');
    const { money, manage } = await rights();
    return wait(deliveryFor(d, money, manage));
  },
  async setStatus(id: string, status: 'DELIVERED' | 'CANCELLED', reason: string) {
    const { money, manage } = await rights();
    if (!manage) return fail('Your role does not allow this.');
    const d = deliveries.find((x) => x.id === id);
    if (!d) return fail('Delivery not found.');
    if (['DELIVERED', 'CANCELLED'].includes(d.status)) return fail(`This delivery is already ${d.status.toLowerCase()}.`);
    if (reason.trim().length < 3) return fail('Please give a reason.');
    const word = status === 'DELIVERED' ? 'delivered' : 'cancelled';
    const line = `[${new Date().toISOString().slice(0, 16).replace('T', ' ')} Admin panel: Preview User] Marked ${word}: ${reason}`;
    d.status = status;
    d.ended_at = d.ended_at ?? new Date().toISOString();
    d.notes = d.notes ? `${d.notes}\n${line}` : line;
    return wait(deliveryFor(d, money, manage));
  },
  async ratings(params: Record<string, unknown>): Promise<RatingPage> {
    const q = String(params.search ?? '').toLowerCase();
    const rows = ratings.filter(
      (r) =>
        (!params.kind || r.kind === params.kind) &&
        (!params.stars || String(r.stars) === String(params.stars)) &&
        (!params.tag || r.tags.includes(String(params.tag))) &&
        (!q || text(r.comment, r.passenger?.full_name, r.passenger?.phone_number).includes(q)) &&
        inRange(r.created_at, params),
    );
    const avg = rows.length ? rows.reduce((s, r) => s + r.stars, 0) / rows.length : null;
    const labels: [string, string][] = [['polite', 'Polite'], ['on_time', 'On Time'], ['safe', 'Safe'], ['clean', 'Clean'], ['respectful', 'Respectful'], ['friendly', 'Friendly']];
    return wait({
      ...page(rows, params),
      summary: {
        average: avg === null ? null : Math.round(avg * 100) / 100,
        total: rows.length,
        by_stars: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [String(n), rows.filter((r) => r.stars === n).length])),
        tags: labels.map(([tag, label]) => ({ tag, label, count: rows.filter((r) => r.tags.includes(tag)).length })),
      },
    });
  },
  async csv(what: 'rides' | 'deliveries', params: Record<string, unknown>) {
    const { money } = await rights();
    const lines: unknown[][] = [];
    if (what === 'rides') {
      lines.push(['Ride ID', 'Created', 'Status', 'Service', 'Booking', 'Passenger', 'Passenger phone', 'State', 'Driver', 'Driver phone', 'Riders', ...(money ? ['Charged (NGN)', 'Fare (NGN)', 'Discount (NGN)'] : [])]);
      for (const r of filterRides(params)) {
        const sum = (k: 'charged' | 'fare' | 'discount') => r.participants.reduce((s, p) => s + (p.payment?.[k] ?? 0), 0);
        lines.push([r.id, r.created_at, r.status, r.service_type, r.option, r.host?.full_name, r.host?.phone_number, r.host?.state, r.driver?.full_name, r.driver?.phone_number, r.participants.length, ...(money ? [sum('charged'), sum('fare'), sum('discount')] : [])]);
      }
    } else {
      lines.push(['Delivery ID', 'Created', 'Status', 'Sender', 'Sender phone', 'State', 'Recipient', 'Recipient phone', 'Driver', 'Driver phone', 'Pickup', 'Drop-off', 'Finished', ...(money ? ['Charged (NGN)', 'Fare (NGN)', 'Discount (NGN)'] : [])]);
      for (const d of filterDeliveries(params)) {
        lines.push([d.id, d.created_at, d.status, d.sender?.full_name, d.sender?.phone_number, d.sender?.state, d.recipient.name, d.recipient.phone, d.driver?.full_name, d.driver?.phone_number, d.pickup, d.destination, d.ended_at, ...(money ? [d.payment?.charged ?? 0, d.payment?.fare ?? 0, d.payment?.discount ?? 0] : [])]);
      }
    }
    return lines.map((l) => l.map(csvCell).join(',')).join('\r\n');
  },
};

