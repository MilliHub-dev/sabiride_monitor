import type { AccountChanges, AppMode, Car, DriverProfile, IdentityRow, PassengerProfile, VerificationRow } from '../api/accounts';
import type { MonitorDriver, MonitorPassenger, Paginated } from '../api/monitor';
import { mockApi } from './access';

/** In-memory drivers and passengers for VITE_USE_MOCK_DATA=true. Example people only. */

const now = Date.now();
const ago = (d: number) => new Date(now - d * 86400_000).toISOString();
const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (message: string) => Promise.reject({ response: { data: { message } } });

const rights = async () => {
  const me = await mockApi.me();
  const has = (k: string) => !!me.isSuperuser || !!me.permissions?.includes(k);
  return { edit: has('accounts.edit'), verify: has('drivers.verify'), money: has('finance.view') };
};

const NAMES = [
  ['Musa', 'Example', 'Lagos', 1, true, 'pending'],
  ['Kunle', 'Example', 'Lagos', 1, true, 'approved'],
  ['Sade', 'Example', 'Lagos', 0, false, 'approved'],
  ['Emeka', 'Example', 'FCT', 1, false, 'pending'],
  ['Halima', 'Example', 'FCT', 1, true, 'approved'],
  ['Tolu', 'Example', 'Oyo', 0, true, 'rejected'],
  ['Ibrahim', 'Example', 'Kano', 1, false, 'not_submitted'],
  ['Blessing', 'Example', 'Rivers', 1, false, 'pending'],
  ['Femi', 'Example', null, 1, false, 'approved'],
  ['Zainab', 'Example', 'Kaduna', 0, true, 'approved'],
] as const;

const drivers: DriverProfile[] = NAMES.map(([first, last, state, type, online, vstatus], i) => ({
  driver_id: `d${i + 1}`,
  account: {
    user_id: `u-d${i + 1}`,
    first_name: first,
    last_name: last,
    full_name: `${first} ${last}`,
    email: `${first.toLowerCase()}@example.com`,
    phone_number: `080${String(10000000 + i * 1234567).slice(0, 8)}`,
    gender: i % 3 === 2 ? 'F' : 'M',
    address: i % 2 ? '12 Example Street' : null,
    state,
    state_standard: state,
    country: 'Nigeria',
    is_active: i !== 8,
    is_staff: false,
    active_profile_type: 'driver',
    total_points: 40 + i * 7,
    joined: ago(200 - i * 15),
    last_login: ago(i * 0.7),
    identity_checked: vstatus === 'approved',
    can_edit: true,
  },
  driver_type: type,
  is_online: online,
  has_push: i % 4 !== 3,
  rating_score: vstatus === 'approved' ? 4.2 + (i % 4) / 10 : null,
  date_joined: ago(200 - i * 15),
  car:
    vstatus === 'not_submitted'
      ? null
      : { driver_license_number: `LAG${48213 + i}AA`, driver_license_expiry: '2028-06', vehicle_manufacturer: type === 0 ? 'Bajaj' : 'Toyota', vehicle_model: type === 0 ? 'Boxer' : 'Corolla', vehicle_year: String(2012 + (i % 8)), vehicle_color: ['Silver', 'Black', 'Blue', 'Red'][i % 4], total_seats: type === 0 ? 1 : 4, plate_number: `KJA-${312 + i}XY`, registered_on: ago(190 - i * 15) },
  verification: {
    status: vstatus,
    comment: vstatus === 'rejected' ? 'Licence photo is blurry - please retake it in good light.' : vstatus === 'approved' ? 'APPROVED' : null,
    submitted_at: vstatus === 'not_submitted' ? null : ago(3 + i),
    updated_at: vstatus === 'not_submitted' ? null : ago(1 + i / 3),
    id_type: vstatus === 'not_submitted' ? null : 'NIN slip',
  },
  subscriptions:
    vstatus === 'approved'
      ? [
          { plan: 'Daily', plan_type: 'daily', price: 1500, start: ago(0.4), end: ago(-0.6), is_active: true },
          { plan: 'Daily', plan_type: 'daily', price: 1500, start: ago(1.4), end: ago(0.4), is_active: false },
          { plan: 'Weekly', plan_type: 'weekly', price: 9000, start: ago(9), end: ago(2), is_active: false },
        ]
      : [],
  rides: { total: vstatus === 'approved' ? 120 + i * 13 : 0, completed: vstatus === 'approved' ? 104 + i * 11 : 0, cancelled: vstatus === 'approved' ? 9 + i : 0, last_ride_at: vstatus === 'approved' ? ago(i * 0.4) : null },
  messages: i < 3 ? [{ channel: 'sms', status: 'sent', error: '', what: 'ride request drivers', created_at: ago(0.03) }, { channel: 'push', status: i === 1 ? 'failed' : 'sent', error: i === 1 ? 'Device is no longer registered' : '', what: 'Morning go-online nudge', created_at: ago(0.8) }] : [],
  can_verify: true,
}));

const PNAMES = [['Amina', 'Lagos'], ['Chidi', 'Lagos'], ['Hauwa', 'FCT'], ['Ifeoma', 'Rivers'], ['Bayo', 'Oyo'], ['Ngozi', 'Enugu'], ['Yusuf', 'Kano'], ['Grace', null]] as const;
const passengers: PassengerProfile[] = PNAMES.map(([first, state], i) => ({
  passenger_id: `p${i + 1}`,
  account: {
    user_id: `u-p${i + 1}`,
    first_name: first,
    last_name: 'Example',
    full_name: `${first} Example`,
    email: `${first.toLowerCase()}.rider@example.com`,
    phone_number: `081${String(20000000 + i * 2345671).slice(0, 8)}`,
    gender: i % 2 ? 'M' : 'F',
    address: null,
    state,
    state_standard: state,
    country: 'Nigeria',
    is_active: i !== 5,
    is_staff: false,
    active_profile_type: 'passenger',
    total_points: 15 + i * 4,
    joined: ago(150 - i * 12),
    last_login: ago(i),
    identity_checked: false,
    can_edit: true,
  },
  is_online: i % 3 === 0,
  has_push: i % 3 !== 2,
  created_at: ago(150 - i * 12),
  rides: { total: 30 - i * 3, completed: 26 - i * 3, cancelled: 2 + (i % 3), last_ride_at: ago(i * 1.5) },
  messages: i === 1 ? [{ channel: 'email', status: 'sent', error: '', what: 'ride unanswered passenger', created_at: ago(0.03) }] : [],
}));

// Selfie checks for some accounts (example data).
const identities: IdentityRow[] = [...drivers.map((d) => d.account), ...passengers.map((p) => p.account)]
  .filter((_, i) => i % 3 !== 2)
  .map((a, i) => ({
    id: `idc-${i}`,
    is_verified: i % 4 !== 1,
    reason: i % 4 !== 1 ? 'Selfie matches the ID photo' : 'Face does not match the ID photo',
    mode: i % 2 ? 'liveness' : 'selfie',
    reference: `DJ-${100200 + i * 37}`,
    selfie_url: null,
    verification_url: 'https://example.com/dojah/verification',
    created_at: ago(30 - i),
    updated_at: ago(30 - i),
    user: { id: a.user_id, full_name: a.full_name, email: a.email, phone_number: a.phone_number, state: a.state, driver_id: drivers.find((d) => d.account.user_id === a.user_id)?.driver_id ?? null, passenger_id: passengers.find((p) => p.account.user_id === a.user_id)?.passenger_id ?? null },
  }));
const modesFor = (userId: string): AppMode[] => {
  const di = drivers.findIndex((d) => d.account.user_id === userId);
  if (di >= 0) return di % 3 === 0 ? ['driver', 'passenger'] : ['driver'];
  return ['passenger'];
};
const INBOX = [
  { message: 'Fuel price update: fares adjusted from Monday', created_at: ago(2) },
  { message: 'Weekend 20% off with code WKND20', created_at: ago(9) },
];

const withRights = async <T extends DriverProfile | PassengerProfile>(p: T): Promise<T> => {
  const r = await rights();
  const check = identities.find((x) => x.user.id === p.account.user_id);
  const out = {
    ...p,
    account: {
      ...p.account,
      can_edit: r.edit && !p.account.is_staff,
      identity_checked: check ? check.is_verified : false,
      identity: r.verify && check ? (({ user: _u, ...rest }) => rest)(check) : null,
      app_modes: modesFor(p.account.user_id),
      inbox: INBOX,
    },
  };
  if ('can_verify' in out) {
    (out as DriverProfile).can_verify = r.verify;
    if (!r.money) (out as DriverProfile).subscriptions = (out as DriverProfile).subscriptions.map((s) => ({ ...s, price: null }));
  }
  return out;
};

const applyAccount = (acc: DriverProfile['account'], body: AccountChanges) => {
  if (body.first_name !== undefined && !body.first_name.trim()) return 'Names cannot be empty.';
  Object.assign(acc, body);
  if (body.state !== undefined) acc.state_standard = body.state;
  acc.full_name = `${acc.first_name} ${acc.last_name}`.trim();
  return null;
};

const page = <T>(rows: T[], params: Record<string, string | number | undefined>): Paginated<T> => {
  const size = 25;
  const p = Number(params.page ?? 1);
  return { count: rows.length, page: p, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), results: rows.slice((p - 1) * size, p * size), facets: { states: [...new Set(rows.map((r) => (r as { state: string | null }).state).filter(Boolean) as string[])].sort() } };
};

const matches = (a: DriverProfile['account'], params: Record<string, string | number | undefined>) => {
  const q = String(params.search ?? '').toLowerCase();
  if (q && !`${a.full_name} ${a.email} ${a.phone_number}`.toLowerCase().includes(q)) return false;
  if (params.state && a.state !== params.state) return false;
  return true;
};

const person = (a: DriverProfile['account']) => ({ id: a.user_id, first_name: a.first_name, last_name: a.last_name, full_name: a.full_name, email: a.email, phone_number: a.phone_number, state: a.state, country: a.country, date_joined: a.joined });

export const accountsMock = {
  listDrivers(params: Record<string, string | number | undefined>) {
    const rows: MonitorDriver[] = drivers
      .filter((d) => matches(d.account, params))
      .filter((d) => (params.is_online === 'true' ? d.is_online : params.is_online === 'false' ? !d.is_online : true))
      .filter((d) => (params.driver_type !== undefined && params.driver_type !== 'all' ? String(d.driver_type) === String(params.driver_type) : true))
      .map((d) => ({ ...person(d.account), driver_id: d.driver_id, is_online: d.is_online, driver_type: d.driver_type, rating_score: d.rating_score, date_joined: d.date_joined }));
    return wait({ data: page(rows, params) });
  },
  listPassengers(params: Record<string, string | number | undefined>) {
    const rows: MonitorPassenger[] = passengers
      .filter((p) => matches(p.account, params))
      .filter((p) => (params.is_online === 'true' ? p.is_online : params.is_online === 'false' ? !p.is_online : true))
      .map((p) => ({ ...person(p.account), passenger_id: p.passenger_id, is_online: p.is_online, created_at: p.created_at }));
    return wait({ data: page(rows, params) });
  },
  async driver(id: string) {
    const d = drivers.find((x) => x.driver_id === id);
    return d ? wait(await withRights(d)) : fail('Driver not found.');
  },
  async updateDriver(id: string, body: AccountChanges) {
    const d = drivers.find((x) => x.driver_id === id)!;
    if (!(await rights()).edit) return fail('Your role does not allow this.');
    const { driver_type, ...rest } = body;
    const problem = applyAccount(d.account, rest);
    if (problem) return fail(problem);
    if (driver_type !== undefined) d.driver_type = driver_type;
    return wait(await withRights(d));
  },
  async updateCar(id: string, body: Partial<Car>) {
    const d = drivers.find((x) => x.driver_id === id)!;
    if (!(await rights()).edit) return fail('Your role does not allow this.');
    if (!d.car && !(body.driver_license_number && body.vehicle_manufacturer && body.vehicle_model && body.vehicle_year && body.vehicle_color && body.driver_license_expiry)) return fail('Fill in every car field to add a car.');
    d.car = { ...(d.car ?? ({} as Car)), ...body, plate_number: body.plate_number?.toUpperCase() ?? d.car?.plate_number ?? null };
    return wait(await withRights(d));
  },
  async documents(id: string) {
    if (!(await rights()).verify) return fail('Your role does not allow this.');
    const d = drivers.find((x) => x.driver_id === id)!;
    if (d.verification.status === 'not_submitted') return fail('This driver has not sent any documents.');
    const art = (label: string, hue: number) =>
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="hsl(${hue},25%,88%)"/><rect x="24" y="24" width="432" height="272" rx="18" fill="none" stroke="hsl(${hue},20%,60%)" stroke-width="3" stroke-dasharray="10 8"/><text x="240" y="170" font-family="Arial" font-size="22" text-anchor="middle" fill="hsl(${hue},20%,35%)">Example: ${label}</text></svg>`);
    const docs = [
      ['car_photo_outer', 'Car (outside)'], ['car_photo_inner', 'Car (inside)'], ['driver_licence', "Driver's licence"], ['vehicle_license', 'Vehicle licence'],
      ['car_cert_of_road_worthiness', 'Roadworthiness certificate'], ['issued_id_card', 'ID card'], ['car_proof_of_ownership', 'Proof of ownership'],
      ['screenshot_of_dashboard', 'Other app: dashboard screenshot'], ['screenshot_of_rating', 'Other app: rating screenshot'], ['screenshot_of_notification', 'Other app: notification screenshot'],
    ].map(([key, label], i) => ({ key, label, url: i < 8 ? art(label, i * 36) : null, error: null }));
    return wait({ ...d.verification, nin: '12345678901', documents: docs, link_minutes: 15 });
  },
  async decide(id: string, decision: 'approve' | 'reject', reason: string) {
    if (!(await rights()).verify) return fail('Your role does not allow this.');
    if (decision === 'reject' && !reason.trim()) return fail('Say why, so the driver knows what to fix. It goes in their email.');
    const d = drivers.find((x) => x.driver_id === id)!;
    d.verification = { ...d.verification, status: decision === 'approve' ? 'approved' : 'rejected', comment: decision === 'approve' ? reason || 'APPROVED' : reason, updated_at: new Date().toISOString() };
    return wait(d.verification);
  },
  async verifications(params: { status: string; search?: string; page?: number }) {
    if (!(await rights()).verify) return fail('Your role does not allow this.');
    const sent = drivers.filter((d) => d.verification.status !== 'not_submitted');
    const count = (s: string) => sent.filter((d) => d.verification.status === s).length;
    const rows: VerificationRow[] = sent
      .filter((d) => params.status === 'all' || d.verification.status === params.status)
      .filter((d) => !params.search || d.account.full_name.toLowerCase().includes(params.search.toLowerCase()))
      .map((d) => ({ driver_id: d.driver_id, name: d.account.full_name, email: d.account.email, phone_number: d.account.phone_number, state: d.account.state, driver_type: d.driver_type, ...d.verification, documents_sent: 8 }));
    return wait({ count: rows.length, page: 1, total_pages: 1, counts: { pending: count('pending'), approved: count('approved'), rejected: count('rejected') }, results: rows });
  },
  async passenger(id: string) {
    const p = passengers.find((x) => x.passenger_id === id);
    return p ? wait(await withRights(p)) : fail('Passenger not found.');
  },
  async identities(params: Record<string, string | number>) {
    if (!(await rights()).verify) return fail('Your role does not allow this.');
    let rows = [...identities].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    if (params.result === 'passed') rows = rows.filter((r) => r.is_verified);
    if (params.result === 'not_passed') rows = rows.filter((r) => !r.is_verified);
    if (params.who === 'driver') rows = rows.filter((r) => r.user.driver_id);
    if (params.who === 'passenger') rows = rows.filter((r) => r.user.passenger_id);
    const q = String(params.search ?? '').toLowerCase();
    if (q) rows = rows.filter((r) => [r.user.full_name, r.user.email, r.reference].some((x) => x.toLowerCase().includes(q)));
    return wait({ ...page(rows, params), counts: { passed: identities.filter((r) => r.is_verified).length, not_passed: identities.filter((r) => !r.is_verified).length } });
  },
  async decideIdentity(id: string, verified: boolean, reason: string) {
    if (!(await rights()).verify) return fail('Your role does not allow this.');
    if (reason.trim().length < 3) return fail('Give a reason (at least 3 characters). It is saved with your name.');
    const row = identities.find((r) => r.id === id);
    if (!row) return fail('Identity check not found.');
    row.is_verified = verified;
    row.reason = reason.trim();
    row.updated_at = new Date().toISOString();
    return wait(row);
  },
  async setAppMode(userId: string, mode: AppMode) {
    if (!(await rights()).edit) return fail('Your role does not allow this.');
    const acc = [...drivers.map((d) => d.account), ...passengers.map((p) => p.account)].find((a) => a.user_id === userId);
    if (!acc) return fail('Account not found.');
    if (!modesFor(userId).includes(mode)) return fail(`${acc.full_name} has no ${mode} account, so they can't be switched to it.`);
    const d = drivers.find((x) => x.account.user_id === userId);
    if (d?.is_online) return fail(`${acc.full_name} is signed in to the driver app as online. Ask them to go offline or close the app, then switch.`);
    acc.active_profile_type = mode;
    return wait({ active_profile_type: mode, app_modes: modesFor(userId) });
  },
  async updatePassenger(id: string, body: AccountChanges) {
    if (!(await rights()).edit) return fail('Your role does not allow this.');
    const p = passengers.find((x) => x.passenger_id === id)!;
    const problem = applyAccount(p.account, body);
    return problem ? fail(problem) : wait(await withRights(p));
  },
};
