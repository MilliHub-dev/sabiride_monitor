import type { Paginated } from '../api/monitor';
import type { Accrual, BonusSettings, Campaign, CampaignInput, Fare, OnlineBonus, PersonLite, PricingSummary, Redemption, ReferralSettings, ReferralState, Zone } from '../api/pricing';
import { mockApi } from './access';

/** In-memory pricing & promotions data for VITE_USE_MOCK_DATA=true. Example people only. */

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (message: string, field?: string) => Promise.reject({ response: { data: { message, errors: field ? { [field]: message } : undefined } } });

const canManage = async () => {
  const m = await mockApi.me();
  return !!m.isSuperuser || !!m.permissions?.includes('pricing.manage');
};
const guard = async () => {
  if (!(await canManage())) throw { response: { status: 403, data: { message: "You don't have permission to do that." } } };
};

const person = (i: number, first: string): PersonLite => ({ id: `u-p${i}`, full_name: `${first} Example`, email: `${first.toLowerCase()}@example.com`, phone_number: `0806${String(2000000 + i * 711113).slice(0, 7)}` });
const DRIVERS = ['Musa', 'Chidi', 'Tunde', 'Ibrahim', 'Emeka', 'Yusuf'].map((n, i) => person(i, n));
const RIDERS = ['Ada', 'Bola', 'Kemi', 'Ngozi', 'Zainab', 'Femi', 'Tola', 'Amaka'].map((n, i) => person(20 + i, n));

const display = (c: Pick<Campaign, 'discount_type' | 'value'>) => (c.discount_type === 'percentage' ? `${c.value}% off` : `NGN ${c.value.toLocaleString()} off`);

function reason(c: Campaign): string | null {
  const t = Date.now();
  if (!c.is_active) return 'Switched off';
  if (new Date(c.valid_from).getTime() > t) return 'Not started yet';
  if (c.valid_to && new Date(c.valid_to).getTime() <= t) return 'Ended';
  if (c.max_uses_total !== null && c.times_redeemed >= c.max_uses_total) return 'Used up';
  if (c.total_budget !== null && c.budget_spent >= c.total_budget) return 'Budget spent';
  return null;
}

function finish(c: Campaign): Campaign {
  c.display_value = display(c);
  c.not_live_reason = reason(c);
  c.is_live = c.not_live_reason === null;
  c.budget_remaining = c.total_budget === null ? null : Math.max(0, c.total_budget - c.budget_spent);
  return c;
}

const base = (over: Partial<Campaign>): Campaign =>
  finish({
    id: 'c-x', name: '', code: null, description: '', auto_apply: true, priority: 0, discount_type: 'fixed_amount', value: 500, display_value: '',
    max_discount_amount: null, min_fare_amount: 0, service_types: [], eligibility: 'all_rides', new_user_days: 30, max_uses_per_user: 1, max_uses_total: null,
    total_budget: null, budget_spent: 0, budget_remaining: null, times_redeemed: 0, unique_users: 0, settled_total: 0, valid_from: ago(24 * 30), valid_to: null,
    is_active: true, is_live: true, not_live_reason: null, created_at: ago(24 * 30), updated_at: ago(24 * 2), ...over,
  });

let campaigns: Campaign[] = [
  base({ id: 'c-1', name: 'Launch - ₦1,000 off first ride', description: '₦1,000 off your first ride', value: 1000, eligibility: 'first_ride', priority: 10, total_budget: 2000000, budget_spent: 1284000, times_redeemed: 1284, unique_users: 1284, settled_total: 1201000 }),
  base({ id: 'c-2', name: 'Weekend 20%', code: 'WKND20', auto_apply: false, discount_type: 'percentage', value: 20, max_discount_amount: 1500, min_fare_amount: 2000, service_types: ['standard', 'luxury'], max_uses_per_user: 2, total_budget: 500000, budget_spent: 186400, times_redeemed: 211, unique_users: 148, settled_total: 171300, valid_to: new Date(now + 9 * 86400_000).toISOString() }),
  base({ id: 'c-3', name: 'First 4 rides ₦300 off', value: 300, max_uses_per_user: 4, new_user_days: 30, eligibility: 'all_rides', total_budget: null, budget_spent: 96300, times_redeemed: 321, unique_users: 97, settled_total: 92100, priority: 5 }),
  base({ id: 'c-4', name: 'Christmas promo (2025)', code: 'XMAS25', auto_apply: false, discount_type: 'percentage', value: 15, max_discount_amount: 1000, total_budget: 300000, budget_spent: 300000, times_redeemed: 402, unique_users: 380, settled_total: 300000, valid_from: ago(24 * 360), valid_to: ago(24 * 340) }),
  base({ id: 'c-5', name: 'Dispatch Friday', code: 'SENDIT', auto_apply: false, service_types: ['dispatch'], value: 250, is_active: false, total_budget: 100000, budget_spent: 12500, times_redeemed: 50, unique_users: 41, settled_total: 12500 }),
];

let redemptions: Redemption[] = Array.from({ length: 26 }, (_, i) => {
  const c = campaigns[i % 3];
  const gross = 2500 + ((i * 937) % 6000);
  const disc = c.discount_type === 'percentage' ? Math.min(Math.round((gross * c.value) / 100), c.max_discount_amount ?? Infinity) : c.value;
  const status: Redemption['status'] = i < 3 ? 'applied' : i === 3 ? 'applied' : i % 9 === 0 ? 'reversed' : 'settled';
  return {
    id: `rd-${i}`,
    created_at: ago(0.4 + i * 3.1),
    campaign: { id: c.id, name: c.name, code: c.code },
    passenger: RIDERS[i % RIDERS.length],
    driver: DRIVERS[i % DRIVERS.length],
    ride_id: `9b1c${String(i).padStart(4, '0')}-1111-4222-8333-44445555${String(i).padStart(4, '0')}`,
    gross_amount: gross,
    discount_amount: disc,
    payable_amount: gross - disc,
    status,
    settled_at: status === 'settled' ? ago(i * 3.1) : null,
    failure_reason: i === 1 || i === 2 ? 'Company float short: has NGN 120.00, needs NGN 1,000.00' : '',
    trip_finished: i !== 0 && i !== 3,
    can_retry: status === 'applied' && i !== 0 && i !== 3,
  };
});

let bonus: BonusSettings = { amount: 1500, period_hours: 24, max_payments_per_driver_per_day: 1, is_active: false, updated_at: ago(72) };
const accruals: Accrual[] = DRIVERS.concat([person(9, 'Sani'), person(10, 'Kunle'), person(11, 'Obinna')]).map((d, i) => {
  const hours = [21.5, 18.2, 15, 9.7, 6.1, 3.3, 22.9, 1.2, 12.4][i];
  return { id: i + 1, driver: d, driver_id: `d-${i}`, accrued_hours: hours, progress: Math.min(1, hours / 24), lifetime_hours: hours + i * 37, total_paid: i * 1500, payments_made: i, last_sampled_at: ago(0.2 + i * 0.1), last_paid_at: i ? ago(24 * i) : null };
});

let fare: Fare = {
  id: 'f-1', fare_title: 'Sabi fares', updated_at: ago(24 * 6), base_charge: 300, cost_per_km: 120, cost_per_min: 15, service_fee: 100, minimum_fare: 150, maximum_fare: 50000,
  driver_debt_floor: 1500, standard_multiplier: 1, shared_multiplier: 0.75, group_multiplier: 0.85, dispatch_multiplier: 0.5, luxury_multiplier: 2.5, peak_hour_multiplier: 1.3,
};

let zones: Zone[] = [
  { id: 'z-1', name: 'Lagos Airport (MMIA)', zone_type: 'airport', trigger: 'either', multiplier: 1.25, fixed_surcharge: 1000, priority: 10, is_active: true, created_at: ago(900), updated_at: ago(100),
    points: [[3.3115, 6.5905], [3.3412, 6.5905], [3.3466, 6.5672], [3.3302, 6.5556], [3.3096, 6.5661]] },
  { id: 'z-2', name: 'Victoria Island', zone_type: 'prime', trigger: 'pickup', multiplier: 1.15, fixed_surcharge: 0, priority: 5, is_active: true, created_at: ago(800), updated_at: ago(300),
    points: [[3.4005, 6.4402], [3.4402, 6.4366], [3.4438, 6.4218], [3.4071, 6.4205]] },
  { id: 'z-3', name: 'Lekki toll', zone_type: 'corridor', trigger: 'both', multiplier: 1, fixed_surcharge: 300, priority: 3, is_active: false, created_at: ago(700), updated_at: ago(600),
    points: [[3.4561, 6.4421], [3.4842, 6.4389], [3.4839, 6.4302], [3.4566, 6.4331]] },
];

let referral: ReferralSettings = { id: '00000000-0000-0000-0000-000000000001', signup_points_for_referrer: 10, signup_points_for_referred: 5, first_ride_points_for_referrer: 20, first_ride_points_for_referred: 10, max_referrals_per_month: 10, is_active: true, created_at: ago(5000), updated_at: ago(5000) };
let referralCopies: ReferralSettings[] = [{ ...referral, id: '5f0c2a8e-7d1b-4c3e-9a55-2b8d7f6e1c90', signup_points_for_referrer: 50, signup_points_for_referred: 25, first_ride_points_for_referrer: 100, first_ride_points_for_referred: 50, max_referrals_per_month: 20, created_at: ago(5100), updated_at: ago(2000) }];

function page<T>(rows: T[], p: Record<string, unknown>): Paginated<T> {
  const size = Number(p.page_size ?? 20);
  const n = Math.max(1, Number(p.page ?? 1));
  return { count: rows.length, page: n, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), results: rows.slice((n - 1) * size, n * size), facets: {} } as Paginated<T>;
}

const has = (hay: (string | null | undefined)[], term: unknown) => !term || hay.some((h) => h?.toLowerCase().includes(String(term).toLowerCase()));

function checkCampaign(c: Campaign): Promise<never> | null {
  if (!c.name.trim()) return fail('Enter the name.', 'name');
  if (!(c.value > 0)) return fail('The discount must be more than 0.', 'value');
  if (c.discount_type === 'percentage' && c.value > 100) return fail('A percentage discount cannot exceed 100.', 'value');
  if (!c.auto_apply && !c.code) return fail('A campaign that is not auto-applied needs a promo code.', 'code');
  if (c.eligibility === 'first_ride' && c.max_uses_per_user > 1)
    return fail(`'First completed ride only' allows one discount per passenger, so it contradicts a per-user limit of ${c.max_uses_per_user}. To discount a passenger's first ${c.max_uses_per_user} rides, choose 'Every qualifying ride' and keep the limit.`, 'eligibility');
  if (c.valid_to && new Date(c.valid_to) <= new Date(c.valid_from)) return fail('End date must be after the start date.', 'valid_to');
  if (c.code && campaigns.some((o) => o.id !== c.id && o.code === c.code)) return fail('Discount Campaign with this Code already exists.', 'code');
  return null;
}

export const pricingMock = {
  async summary(): Promise<PricingSummary> {
    return wait({
      campaigns_live: campaigns.filter((c) => c.is_live).length,
      campaigns_total: campaigns.length,
      discounts_waiting: redemptions.filter((r) => r.status === 'applied').length,
      online_bonus_on: bonus.is_active,
      zones_active: zones.filter((z) => z.is_active).length,
      zones_total: zones.length,
      referrals_on: referral.is_active,
    });
  },
  async campaigns(p: Record<string, unknown>) {
    let rows = campaigns.map((c) => finish({ ...c })).filter((c) => has([c.name, c.code, c.description], p.search));
    if (p.state === 'live') rows = rows.filter((c) => c.is_live);
    if (p.state === 'not_live') rows = rows.filter((c) => !c.is_live);
    if (p.state === 'off') rows = rows.filter((c) => !c.is_active);
    rows.sort((a, b) => b.priority - a.priority);
    return wait(page(rows, p));
  },
  async campaign(id: string) {
    const c = campaigns.find((x) => x.id === id);
    if (!c) return fail('Discount not found.');
    const counts: Record<string, number> = {};
    redemptions.filter((r) => r.campaign.id === id).forEach((r) => (counts[r.status] = (counts[r.status] ?? 0) + 1));
    return wait({ ...finish({ ...c }), counts });
  },
  async createCampaign(body: CampaignInput) {
    await guard();
    const c = base({ ...body, id: `c-${Date.now()}`, code: body.code ? body.code.trim().toUpperCase() : null, created_at: new Date().toISOString(), valid_from: body.valid_from ?? new Date().toISOString(), unique_users: 0 } as Partial<Campaign>);
    const bad = checkCampaign(c);
    if (bad) return bad;
    campaigns = [c, ...campaigns];
    return wait(c);
  },
  async updateCampaign(id: string, body: CampaignInput) {
    await guard();
    const old = campaigns.find((x) => x.id === id);
    if (!old) return fail('Discount not found.');
    const next = finish({ ...old, ...body, code: body.code !== undefined ? (body.code ? body.code.trim().toUpperCase() : null) : old.code, updated_at: new Date().toISOString() });
    const bad = checkCampaign(next);
    if (bad) return bad;
    campaigns = campaigns.map((x) => (x.id === id ? next : x));
    return wait(next);
  },
  async redemptions(p: Record<string, unknown>) {
    let rows = redemptions.filter((r) => !p.campaign || r.campaign.id === p.campaign);
    const counts: Record<string, number> = {};
    rows.forEach((r) => (counts[r.status] = (counts[r.status] ?? 0) + 1));
    counts.waiting = rows.filter((r) => r.status === 'applied').length;
    if (p.status === 'waiting') rows = rows.filter((r) => r.status === 'applied');
    else if (p.status) rows = rows.filter((r) => r.status === p.status);
    rows = rows.filter((r) => has([r.passenger?.full_name, r.passenger?.email, r.driver?.full_name, r.driver?.email, r.campaign.name, r.campaign.code, r.ride_id], p.search));
    return wait({ ...page(rows, p), counts });
  },
  async retry(ids?: string[]) {
    await guard();
    const pool = ids ? redemptions.filter((r) => ids.includes(r.id)) : redemptions.filter((r) => r.status === 'applied');
    const skipped: { id: string; reason: string }[] = [];
    let queued = 0;
    for (const r of pool) {
      if (r.status === 'settled') skipped.push({ id: r.id, reason: 'Already paid' });
      else if (r.status === 'reversed') skipped.push({ id: r.id, reason: 'Trip was cancelled' });
      else if (!r.trip_finished) skipped.push({ id: r.id, reason: 'Trip not finished yet' });
      else {
        queued += 1;
        r.status = 'settled';
        r.settled_at = new Date().toISOString();
        r.failure_reason = '';
        r.can_retry = false;
      }
    }
    return wait({ queued, skipped });
  },
  async bonus(): Promise<OnlineBonus> {
    return wait({
      settings: bonus,
      totals: { total_paid: accruals.reduce((s, a) => s + a.total_paid, 0), payments_made: accruals.reduce((s, a) => s + a.payments_made, 0), drivers: accruals.length, close_to_payment: accruals.filter((a) => a.progress >= 0.75).length },
      company: { email: 'finance@example.com', balance: 184250 },
    });
  },
  async saveBonus(body: Partial<BonusSettings>) {
    await guard();
    const next = { ...bonus, ...body };
    if (next.is_active && !(next.amount > 0)) return fail('Set an amount above ₦0 before switching the bonus on.', 'amount');
    if (!(next.period_hours >= 1 && next.period_hours <= 720)) return fail("The hours online can't be less than 1.", 'period_hours');
    bonus = { ...next, updated_at: new Date().toISOString() };
    return wait({ settings: bonus, company: { email: 'finance@example.com', balance: 184250 } });
  },
  async accruals(p: Record<string, unknown>) {
    let rows = accruals.filter((a) => has([a.driver.full_name, a.driver.email, a.driver.phone_number], p.search));
    rows = [...rows].sort((a, b) => (p.order === 'paid' ? b.total_paid - a.total_paid : b.accrued_hours - a.accrued_hours));
    return wait(page(rows, p));
  },
  async fare() {
    return wait({ fare, other_rows: 0 });
  },
  async saveFare(body: Partial<Fare>) {
    await guard();
    const next = { ...fare, ...body };
    if (next.maximum_fare <= next.minimum_fare) return fail('The highest fare must be more than the lowest fare.', 'maximum_fare');
    fare = { ...next, updated_at: new Date().toISOString() };
    return wait({ fare, other_rows: 0 });
  },
  async zones() {
    return wait({ results: [...zones].sort((a, b) => b.priority - a.priority) });
  },
  async createZone(body: Partial<Zone>) {
    await guard();
    if (!body.name?.trim()) return fail('Enter the name.', 'name');
    if (!body.points || body.points.length < 3) return fail('A zone needs at least 3 corners.', 'points');
    if (zones.some((z) => z.name.toLowerCase() === body.name!.trim().toLowerCase())) return fail('Another zone already has that name.', 'name');
    const z: Zone = { id: `z-${Date.now()}`, zone_type: 'prime', trigger: 'pickup', multiplier: 1, fixed_surcharge: 0, priority: 1, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body, name: body.name.trim() } as Zone;
    zones = [z, ...zones];
    return wait(z);
  },
  async updateZone(id: string, body: Partial<Zone>) {
    await guard();
    const old = zones.find((z) => z.id === id);
    if (!old) return fail('Zone not found.');
    if (body.points && body.points.length < 3) return fail('A zone needs at least 3 corners.', 'points');
    const next = { ...old, ...body, updated_at: new Date().toISOString() };
    zones = zones.map((z) => (z.id === id ? next : z));
    return wait(next);
  },
  async referrals(): Promise<ReferralState> {
    return wait({ settings: referral, unused_copies: referralCopies });
  },
  async saveReferrals(body: Partial<ReferralSettings>) {
    await guard();
    referral = { ...referral, ...body, updated_at: new Date().toISOString() };
    return wait({ settings: referral, unused_copies: referralCopies });
  },
  async resolveReferrals(keep: string) {
    await guard();
    const pick = referralCopies.find((c) => c.id === keep);
    if (pick) referral = { ...pick, id: referral.id, created_at: referral.created_at, updated_at: new Date().toISOString() };
    referralCopies = [];
    return wait({ settings: referral, unused_copies: referralCopies });
  },
};
