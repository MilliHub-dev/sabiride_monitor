import type { Adjustment, AdjustmentStatus, MoneySummary, PaymentRow, Plan, Revenue, RevenuePeriod, SubscriptionRow, TransactionRow, WalletDetail, WalletRow, WithdrawalRow } from '../api/money';
import type { Paginated, Person } from '../api/monitor';
import { mockApi } from './access';

/** In-memory money data for VITE_USE_MOCK_DATA=true. Example people only. */

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (message: string) => Promise.reject({ response: { data: { message } } });
const THRESHOLD = 50000;

const me = async () => {
  const m = await mockApi.me();
  const has = (k: string) => !!m.isSuperuser || !!m.permissions?.includes(k);
  return { manage: has('finance.manage'), superuser: !!m.isSuperuser, owner: !!m.isSuperuser || !!m.role?.is_owner, name: m.name };
};

const STATES = ['Lagos', 'Lagos', 'FCT', 'Oyo', 'Rivers', 'Kano'];
const person = (i: number, first: string): Person => ({
  id: `u-m${i}`,
  first_name: first,
  last_name: 'Example',
  full_name: `${first} Example`,
  email: `${first.toLowerCase()}@example.com`,
  phone_number: `0805${String(1000000 + i * 613577).slice(0, 7)}`,
  state: STATES[i % STATES.length],
  country: 'Nigeria',
  date_joined: ago(3000 - i * 40),
});

const NAMES: [string, WalletRow['holder'], number][] = [
  ['Musa', ['driver'], 18450],
  ['Kunle', ['driver'], 7200],
  ['Sade', ['driver'], -350],
  ['Halima', ['driver'], 42900],
  ['Zainab', ['driver'], 0],
  ['Emeka', ['driver'], 1250],
  ['Ada', ['passenger'], 5000],
  ['Bayo', ['passenger'], 0],
  ['Chioma', ['passenger'], 12300],
  ['Dayo', ['passenger'], 800],
  ['Efe', ['passenger'], 0],
  ['Funmi', ['passenger', 'driver'], 3150],
  ['Operations', ['staff'], 1250000],
];

const wallets: WalletDetail[] = NAMES.map(([first, holder, balance], i) => ({
  id: i + 1,
  user: { ...person(i, first), email: first === 'Operations' ? 'company@example.com' : `${first.toLowerCase()}@example.com` },
  balance,
  holder,
  is_active: i !== 10,
  is_company: first === 'Operations',
  virtual_account: holder.includes('passenger') || holder.includes('driver') ? { account_name: `Sabi/${first} Example`, account_number: `98${String(10000000 + i * 1234567).slice(0, 8)}`, bank_name: 'Wema Bank', is_active: true } : null,
  transactions: [],
  withdrawals: [],
  adjustments: [],
  can_adjust: true,
  approval_threshold: THRESHOLD,
}));

const TYPES = ['Deposit', 'Ride Discount Subsidy', 'Service Fee', 'transfer', 'Daily subscription', 'Online Time Bonus', 'Transfer'];
const TSTATUS = ['completed', 'Completed', 'success', 'pending', 'failed', 'Completed', 'completed'];
let txId = 1;
const transactions: TransactionRow[] = Array.from({ length: 60 }, (_, i) => {
  const w = wallets[i % 12];
  return {
    id: txId++,
    type: TYPES[i % TYPES.length],
    recipient: i % 3 === 0 ? 'RCP_8f3k2' : w.user.email,
    amount: [1500, 300, 120, 5000, 500, 250, 2000][i % 7] + (i % 5) * 100,
    fee: TYPES[i % TYPES.length] === 'transfer' ? 25 : 0,
    status: TSTATUS[i % TSTATUS.length],
    reference: `SabiRide-${(0x9a3f00 + i * 7741).toString(16)}`,
    timestamp: ago(i * 5 + 1),
    wallet_id: w.id,
    user: w.user,
  };
});
wallets.forEach((w) => (w.transactions = transactions.filter((t) => t.wallet_id === w.id)));

const withdrawals: WithdrawalRow[] = Array.from({ length: 14 }, (_, i) => {
  const w = wallets[i % 6];
  const status = i === 0 ? 'pending' : i === 3 ? 'pending' : i % 5 === 4 ? 'failed' : 'success';
  const created = i === 3 ? ago(5) : ago(i * 9 + 0.2);
  return { id: i + 1, reference: `wd-${(0x4c1d00 + i * 3313).toString(16)}`, recipient_code: `RCP_${i}x`, amount: 2000 + i * 750, reason: `Withdrawal by ${w.user.email}`, status, stuck: i === 3, created_at: created, updated_at: created, user: w.user, wallet_id: w.id };
});
wallets.forEach((w) => (w.withdrawals = withdrawals.filter((t) => t.wallet_id === w.id)));

const adjustments: Adjustment[] = [
  { id: 'adj-1', wallet_id: 4, user: wallets[3].user, direction: 'credit', amount: 75000, reason: 'Refund: rides paid twice during the 2 Dec outage', status: 'pending', requested_by: 'Grace Example', decided_by: null, decided_at: null, decision_note: '', balance_before: null, balance_after: null, created_at: ago(2), mine: false, can_decide: true },
  { id: 'adj-2', wallet_id: 1, user: wallets[0].user, direction: 'credit', amount: 2500, reason: 'Fare dispute settled in driver’s favour', status: 'applied', requested_by: 'Grace Example', decided_by: null, decided_at: null, decision_note: '', balance_before: 15950, balance_after: 18450, created_at: ago(26), mine: false, can_decide: false },
  { id: 'adj-3', wallet_id: 9, user: wallets[8].user, direction: 'debit', amount: 60000, reason: 'Reverse duplicate deposit', status: 'rejected', requested_by: 'Grace Example', decided_by: 'Tunde Example', decided_at: ago(40), decision_note: 'Paystack shows only one deposit', balance_before: null, balance_after: null, created_at: ago(44), mine: false, can_decide: false },
];

const plans: Plan[] = [
  { id: 1, plan_name: 'Daily', plan_type: 'daily', duration: 1, days: 1, description: 'Go online for one day.', price: 500, active: true, constraint_type: 'any', grace_enabled: true, grace_min_rides: 3, grace_min_earnings: 5000, grace_high_value_earnings: 15000, grace_max_days: 3, subscribers: 412, active_now: 63 },
  { id: 2, plan_name: 'Weekly', plan_type: 'weekly', duration: 7, days: 7, description: 'Seven days of access.', price: 3000, active: true, constraint_type: 'any', grace_enabled: false, grace_min_rides: 0, grace_min_earnings: 0, grace_high_value_earnings: null, grace_max_days: null, subscribers: 128, active_now: 41 },
  { id: 3, plan_name: 'Monthly', plan_type: 'monthly', duration: 30, days: 30, description: '', price: 10000, active: true, constraint_type: 'any', grace_enabled: false, grace_min_rides: 0, grace_min_earnings: 0, grace_high_value_earnings: null, grace_max_days: null, subscribers: 37, active_now: 22 },
  { id: 4, plan_name: 'Welcome week', plan_type: 'custom', duration: 7, days: 7, description: 'Free first week for new drivers.', price: 0, active: false, constraint_type: 'new_users_only', grace_enabled: false, grace_min_rides: 0, grace_min_earnings: 0, grace_high_value_earnings: null, grace_max_days: null, subscribers: 90, active_now: 0 },
];

const subs: SubscriptionRow[] = Array.from({ length: 18 }, (_, i) => {
  const w = wallets[i % 6];
  const p = plans[i % 3];
  const end = now + (i % 3 === 0 ? -1 : 1) * (6 + i) * 3600_000;
  const expired = end < now;
  return {
    id: i + 1,
    driver: { ...w.user, driver_id: `d${(i % 6) + 1}` },
    plan: { id: p.id, name: p.plan_name, price: p.price },
    start_date: new Date(end - p.days * 86400_000).toISOString(),
    end_date: new Date(end).toISOString(),
    expired,
    grace: expired ? (i % 2 ? { in_grace: true, reason: 'Paid but has only done 1 of 3 rides; can stay online until then.', rides: 1, earnings: 1800, ends_at: new Date(end + 2 * 86400_000).toISOString() } : { in_grace: false, reason: 'Plan used up: 5 rides and ₦9,400 earned.', rides: 5, earnings: 9400, ends_at: null }) : null,
  };
});

const DRIVER_IDS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];
const payments: PaymentRow[] = Array.from({ length: 40 }, (_, i) => {
  const fare = 1500 + ((i * 433) % 3500);
  const discount = i % 4 === 0 ? 300 : 0;
  return { id: `pay-${i}`, kind: i % 5 === 4 ? 'delivery' : 'ride', object_id: `obj-${i}`, payer: wallets[6 + (i % 6)].user, charged: fare - discount, fare, discount, status: ['confirmed', 'confirmed', 'pending', 'confirmed', 'cancelled'][i % 5], created_at: ago(i * 4 + 1) };
});

const page = <T>(rows: T[], params: Record<string, unknown>): Paginated<T> => {
  const size = 25;
  const p = Number(params.page ?? 1);
  return { count: rows.length, page: p, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), results: rows.slice((p - 1) * size, p * size) };
};
const inRange = (iso: string | null, params: Record<string, unknown>) => {
  if (!iso) return true;
  const d = iso.slice(0, 10);
  return !(params.date_from && d < String(params.date_from)) && !(params.date_to && d > String(params.date_to));
};
const has = (q: unknown, ...parts: (string | null | undefined)[]) => !q || parts.filter(Boolean).join(' ').toLowerCase().includes(String(q).toLowerCase());
const row = (w: WalletDetail): WalletRow => ({ id: w.id, user: w.user, balance: w.balance, holder: w.holder, is_active: w.is_active });
const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function filterTx(params: Record<string, unknown>) {
  return transactions.filter((t) => (!params.type || t.type === params.type) && (!params.status || t.status.toLowerCase() === String(params.status)) && has(params.search, t.user?.full_name, t.user?.email, t.user?.phone_number, t.reference, t.recipient) && inRange(t.timestamp, params));
}
function filterPay(params: Record<string, unknown>) {
  const st: Record<string, string> = { '0': 'pending', '1': 'confirmed', '2': 'cancelled' };
  return payments.filter((p) => (!params.kind || p.kind === params.kind) && (!params.status || p.status === st[String(params.status)]) && has(params.search, p.payer?.full_name, p.payer?.phone_number) && inRange(p.created_at, params));
}

async function withRights(a: Adjustment): Promise<Adjustment> {
  const m = await me();
  return { ...a, can_decide: a.status === 'pending' && m.manage && (m.superuser || !a.mine) };
}

export const moneyMock = {
  async summary(): Promise<MoneySummary> {
    const m = await me();
    const total = (f: (w: WalletDetail) => boolean) => wallets.filter(f).reduce((s, w) => s + w.balance, 0);
    const company = wallets.find((w) => w.is_company)!;
    return wait({
      wallets: { count: wallets.length, funded: wallets.filter((w) => w.balance > 0).length, total: total(() => true), drivers: total((w) => w.holder.includes('driver')), passengers: total((w) => w.holder.includes('passenger')), owing_count: wallets.filter((w) => w.balance < 0).length, owing_total: total((w) => w.balance < 0) },
      company: { email: company.user.email, name: company.user.full_name, balance: company.balance, wallet_id: company.id },
      withdrawals: { pending: withdrawals.filter((w) => w.status === 'pending').length, pending_amount: withdrawals.filter((w) => w.status === 'pending').reduce((s, w) => s + w.amount, 0), stuck: withdrawals.filter((w) => w.stuck).length },
      adjustments_pending: adjustments.filter((a) => a.status === 'pending').length,
      approval_threshold: THRESHOLD,
      can_manage: m.manage,
      is_owner: m.owner,
    });
  },
  async wallets(params: Record<string, unknown>) {
    const bands: Record<string, (b: number) => boolean> = { funded: (b) => b > 0, empty: (b) => b === 0, owing: (b) => b < 0, over_1000: (b) => b > 1000, over_10000: (b) => b > 10000 };
    const rows = wallets
      .filter((w) => (!params.holder || w.holder.includes(params.holder as WalletRow['holder'][number])) && (!params.balance || bands[String(params.balance)]?.(w.balance)) && (!params.state || w.user.state === params.state) && has(params.search, w.user.full_name, w.user.email, w.user.phone_number))
      .sort((a, b) => b.balance - a.balance)
      .map(row);
    return wait({ ...page(rows, params), facets: { states: [...new Set(wallets.map((w) => w.user.state).filter(Boolean) as string[])].sort() } });
  },
  async wallet(id: number) {
    const w = wallets.find((x) => x.id === id);
    if (!w) return fail('Wallet not found.');
    const m = await me();
    return wait({ ...w, can_adjust: m.manage, adjustments: await Promise.all(adjustments.filter((a) => a.wallet_id === id).map(withRights)) });
  },
  async adjust(id: number, body: { direction: 'credit' | 'debit'; amount: string; reason: string }) {
    const m = await me();
    if (!m.manage) return fail('Your role does not allow this.');
    const w = wallets.find((x) => x.id === id)!;
    const amount = Number(String(body.amount).replace(/,/g, ''));
    if (!(amount > 0)) return fail('The amount must be more than zero.');
    if (body.reason.trim().length < 3) return fail('Please give a reason.');
    if (body.direction === 'debit' && amount > w.balance) return fail(`This wallet only holds ₦${w.balance.toLocaleString()}; a debit can't take it below zero.`);
    const a: Adjustment = { id: `adj-${Date.now()}`, wallet_id: id, user: w.user, direction: body.direction, amount, reason: body.reason, status: 'pending', requested_by: m.name, decided_by: null, decided_at: null, decision_note: '', balance_before: null, balance_after: null, created_at: new Date().toISOString(), mine: true, can_decide: false };
    if (amount <= THRESHOLD) {
      a.balance_before = w.balance;
      w.balance += body.direction === 'credit' ? amount : -amount;
      a.balance_after = w.balance;
      a.status = 'applied';
      const t: TransactionRow = { id: txId++, type: body.direction === 'credit' ? 'Admin credit' : 'Admin debit', recipient: w.user.email, amount, fee: 0, status: 'Completed', reference: `SabiAdmin-${Date.now().toString(16)}`, timestamp: new Date().toISOString(), wallet_id: id, user: w.user };
      transactions.unshift(t);
      w.transactions.unshift(t);
    }
    adjustments.unshift(a);
    return { adjustment: await withRights(a), wallet: await this.wallet(id) };
  },
  async adjustments(params: Record<string, unknown>) {
    const wanted = (params.status as string | undefined) ?? 'pending';
    const rows = await Promise.all(adjustments.filter((a) => wanted === 'all' || !params.status || a.status === wanted).map(withRights));
    const counts = Object.fromEntries((['pending', 'applied', 'rejected', 'cancelled', 'failed'] as AdjustmentStatus[]).map((s) => [s, adjustments.filter((a) => a.status === s).length])) as Record<AdjustmentStatus, number>;
    return wait({ ...page(rows, params), counts });
  },
  async decide(id: string, action: 'approve' | 'reject', note: string) {
    const m = await me();
    const a = adjustments.find((x) => x.id === id)!;
    if (a.status !== 'pending') return fail('This change is already decided.');
    if (action === 'approve') {
      if (!m.manage || (a.mine && !m.superuser)) return fail('Someone other than the person who asked must approve this change.');
      const w = wallets.find((x) => x.id === a.wallet_id)!;
      a.balance_before = w.balance;
      w.balance += a.direction === 'credit' ? a.amount : -a.amount;
      a.balance_after = w.balance;
      a.status = 'applied';
    } else {
      a.status = a.mine ? 'cancelled' : 'rejected';
      a.decision_note = note;
    }
    a.decided_by = m.name;
    a.decided_at = new Date().toISOString();
    return wait(await withRights(a));
  },
  async transactions(params: Record<string, unknown>) {
    return wait({ ...page(filterTx(params), params), facets: { types: [...new Set(transactions.map((t) => t.type))].sort(), statuses: [...new Set(transactions.map((t) => t.status.toLowerCase()))].sort() } });
  },
  async withdrawals(params: Record<string, unknown>) {
    const rows = withdrawals.filter((w) => (!params.status || (params.status === 'stuck' ? w.stuck : w.status === params.status)) && has(params.search, w.user?.full_name, w.user?.email, w.reference) && inRange(w.created_at, params));
    const counts: Record<string, number> = { stuck: withdrawals.filter((w) => w.stuck).length };
    withdrawals.forEach((w) => (counts[w.status] = (counts[w.status] ?? 0) + 1));
    return wait({ ...page(rows, params), counts });
  },
  async payments(params: Record<string, unknown>) {
    const rows = filterPay(params);
    const sum = (k: 'charged' | 'fare' | 'discount') => rows.reduce((s, p) => s + (p[k] ?? 0), 0);
    return wait({ ...page(rows, params), totals: { charged: sum('charged'), fare: sum('fare'), discount: sum('discount') } });
  },
  async plans() {
    return wait({ results: plans, can_manage: (await me()).manage });
  },
  async createPlan(body: Partial<Plan>) {
    if (!(await me()).manage) return fail('Your role does not allow this.');
    if (!body.plan_name?.trim()) return fail('Give the plan a name.');
    if (plans.some((p) => p.plan_name.toLowerCase() === body.plan_name!.trim().toLowerCase())) return fail('A plan with that name already exists.');
    const t = body.plan_type ?? 'daily';
    const p: Plan = { id: plans.length + 1, plan_name: body.plan_name.trim(), plan_type: t, duration: body.duration ?? 1, days: { daily: 1, weekly: 7, monthly: 30, custom: body.duration ?? 1 }[t], description: body.description ?? '', price: Number(body.price ?? 0), active: body.active ?? true, constraint_type: body.constraint_type ?? 'any', grace_enabled: !!body.grace_enabled, grace_min_rides: Number(body.grace_min_rides ?? 0), grace_min_earnings: Number(body.grace_min_earnings ?? 0), grace_high_value_earnings: body.grace_high_value_earnings ?? null, grace_max_days: body.grace_max_days ?? null, subscribers: 0, active_now: 0 };
    plans.push(p);
    return wait(p);
  },
  async updatePlan(id: number, body: Partial<Plan>) {
    if (!(await me()).manage) return fail('Your role does not allow this.');
    const p = plans.find((x) => x.id === id)!;
    Object.assign(p, body);
    p.days = { daily: 1, weekly: 7, monthly: 30, custom: p.duration }[p.plan_type];
    return wait(p);
  },
  async subscriptions(params: Record<string, unknown>) {
    const rows = subs.filter((s) => (!params.plan || String(s.plan.id) === String(params.plan)) && (!params.state || (params.state === 'expired' ? s.expired : !s.expired)) && has(params.search, s.driver.full_name, s.driver.phone_number, s.driver.email));
    return wait({ ...page(rows, params), can_manage: (await me()).manage });
  },
  async extend(id: number, days: number, reason: string) {
    if (!(await me()).manage) return fail('Your role does not allow this.');
    if (!(days >= 1 && days <= 90)) return fail('You can extend by 1 to 90 days at a time.');
    if (reason.trim().length < 3) return fail('Please give a reason.');
    const s = subs.find((x) => x.id === id)!;
    const from = Math.max(new Date(s.end_date!).getTime(), Date.now());
    s.end_date = new Date(from + days * 86400_000).toISOString();
    s.expired = false;
    s.grace = null;
    return wait(s);
  },
  async give(driverId: string, planId: number, reason: string) {
    if (!(await me()).manage) return fail('Your role does not allow this.');
    if (reason.trim().length < 3) return fail('Please give a reason.');
    const p = plans.find((x) => x.id === planId)!;
    const w = wallets[Math.max(0, DRIVER_IDS.indexOf(driverId))];
    const s: SubscriptionRow = { id: subs.length + 1, driver: { ...w.user, driver_id: driverId }, plan: { id: p.id, name: p.plan_name, price: p.price }, start_date: new Date().toISOString(), end_date: new Date(Date.now() + p.days * 86400_000).toISOString(), expired: false, grace: null };
    subs.unshift(s);
    return wait(s);
  },
  async revenue(params: { period: RevenuePeriod; date_from?: string; date_to?: string }): Promise<Revenue> {
    const { MOCK_OVERVIEW } = await import('./overview');
    const label = params.period === 'custom' ? `${params.date_from} to ${params.date_to}` : params.period.replace('_', ' ').replace(/^./, (c) => c.toUpperCase());
    return wait({ period: params.period, period_label: label, metrics: MOCK_OVERVIEW.revenue! });
  },
  async setCompany(email: string) {
    if (!(await me()).owner) return fail('Only the Owner role can change the company wallet.');
    const w = wallets.find((x) => x.user.email.toLowerCase() === email.toLowerCase());
    if (!w) return fail('No account uses that email.');
    if (!w.holder.includes('staff')) return fail('The company wallet must belong to a team (staff) account.');
    wallets.forEach((x) => (x.is_company = x === w));
    return wait({ email: w.user.email });
  },
  async csv(what: 'transactions' | 'payments', params: Record<string, unknown>) {
    const lines: unknown[][] =
      what === 'transactions'
        ? [['Date', 'Name', 'Email', 'Phone', 'Type', 'Amount (NGN)', 'Fee (NGN)', 'Status', 'Reference', 'Recipient'], ...filterTx(params).map((t) => [t.timestamp, t.user?.full_name, t.user?.email, t.user?.phone_number, t.type, t.amount, t.fee, t.status, t.reference, t.recipient])]
        : [['Date', 'For', 'Ride or delivery ID', 'Payer', 'Payer phone', 'Charged (NGN)', 'Fare (NGN)', 'Discount (NGN)', 'Status'], ...filterPay(params).map((p) => [p.created_at, p.kind, p.object_id, p.payer?.full_name, p.payer?.phone_number, p.charged, p.fare, p.discount, p.status])];
    return lines.map((l) => l.map(csvCell).join(',')).join('\r\n');
  },
};
