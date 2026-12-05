import type { AlertRule, Audience, Channel, Delivery, Message, NewMessage, Person, Reach, StatesInfo, Summary, Template, Unanswered } from '../api/messaging';
import { mockApi } from './access';

/** In-memory stand-in for the messaging API (VITE_USE_MOCK_DATA=true). Example people only. */

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const ahead = (h: number) => new Date(now + h * 3600_000).toISOString();
const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 160));
const fail = (message: string) => Promise.reject({ response: { data: { message } } });

const perms = async () => {
  const me = await mockApi.me();
  const has = (k: string) => !!me.isSuperuser || !!me.permissions?.includes(k);
  return { me, approve: has('messages.approve'), send: has('messages.send') };
};

const STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
const DRIVERS: Record<string, number> = { Lagos: 412, FCT: 168, Rivers: 74, Oyo: 51, Kano: 33, Ogun: 29, Enugu: 18, Kaduna: 14, Edo: 9, Delta: 7 };
const PASSENGERS: Record<string, number> = { Lagos: 5120, FCT: 1890, Rivers: 610, Oyo: 402, Kano: 260, Ogun: 330, Enugu: 140, Kaduna: 120, Edo: 88, Delta: 61 };

const base = (m: Partial<Message>): Message => ({
  id: crypto.randomUUID(),
  title: '',
  channels: ['push'],
  audience: { type: 'all_drivers', online: 'any' },
  audience_label: 'All drivers',
  content: {},
  status: 'sent',
  repeat: 'none',
  send_at: null,
  next_run_at: null,
  recipient_count: 0,
  needs_approval: false,
  source: 'panel',
  created_by: 'Amina Example',
  created_at: ago(30),
  approved_by: null,
  approved_at: null,
  decision_note: '',
  run_count: 1,
  last_sent_at: ago(29),
  stats: {},
  last_error: '',
  can_approve: false,
  can_cancel: false,
  is_mine: false,
  ...m,
});

let messages: Message[] = [
  base({
    title: 'Weekend bonus reminder',
    channels: ['push', 'sms'],
    audience: { type: 'drivers_in_state', state: 'Lagos', online: 'offline' },
    audience_label: 'Offline drivers in Lagos',
    content: { push: { title: 'Weekend bonus is on', body: 'Hi {first_name}, complete 10 rides this weekend and earn an extra ₦5,000.' }, sms: { body: 'Sabi Ride: Hi {first_name}, complete 10 rides this weekend and earn an extra N5,000. Go online now.' } },
    status: 'pending_approval',
    recipient_count: 286,
    needs_approval: true,
    created_by: 'Tunde Example',
    created_at: ago(1.2),
    run_count: 0,
    last_sent_at: null,
    send_at: ahead(20),
    next_run_at: ahead(20),
  }),
  base({
    title: 'Morning go-online nudge',
    channels: ['push'],
    audience: { type: 'all_drivers', online: 'offline' },
    audience_label: 'All offline drivers',
    content: { push: { title: 'Riders are waiting', body: 'Good morning {first_name}! Rush hour is starting - go online to get trips.' } },
    status: 'scheduled',
    repeat: 'daily',
    recipient_count: 590,
    needs_approval: true,
    approved_by: 'Preview Admin',
    approved_at: ago(100),
    run_count: 4,
    last_sent_at: ago(18),
    send_at: ago(100),
    next_run_at: ahead(6),
    stats: { push: { sent: 2190, failed: 84, skipped: 86 } },
  }),
  base({
    title: 'App update notice',
    channels: ['email', 'push'],
    audience: { type: 'all_passengers', online: 'any' },
    audience_label: 'All passengers',
    content: { email: { subject: 'Sabi Ride just got faster', body: 'Hi {first_name},\n\nWe have updated the app with quicker pickups and clearer prices.\n\nUpdate from your app store today.' }, push: { title: 'New version available', body: 'Quicker pickups and clearer prices. Update today.' } },
    recipient_count: 9480,
    needs_approval: true,
    approved_by: 'Preview Admin',
    approved_at: ago(49),
    created_at: ago(50),
    last_sent_at: ago(48),
    stats: { email: { sent: 9102, failed: 31, skipped: 347 }, push: { sent: 7020, failed: 410, skipped: 2050 } },
  }),
  base({
    title: 'Document check for Musa',
    channels: ['sms'],
    audience: { type: 'selected', user_ids: ['x'] },
    audience_label: '1 selected person',
    content: { sms: { body: 'Sabi Ride: Hi {first_name}, please re-upload your licence in the driver app so we can finish your check.' } },
    recipient_count: 1,
    created_at: ago(70),
    last_sent_at: ago(70),
    stats: { sms: { sent: 1, failed: 0, skipped: 0 } },
  }),
  base({
    title: 'Holiday promo (wrong date)',
    channels: ['sms'],
    audience: { type: 'all_passengers', online: 'any' },
    audience_label: 'All passengers',
    content: { sms: { body: 'Sabi Ride: 20% off all rides on Friday!' } },
    status: 'rejected',
    recipient_count: 9480,
    needs_approval: true,
    approved_by: 'Preview Admin',
    approved_at: ago(120),
    decision_note: 'Date is wrong - promo is Saturday.',
    created_at: ago(122),
    run_count: 0,
    last_sent_at: null,
  }),
];

const deliveries = (m: Message): Delivery[] =>
  m.run_count === 0
    ? []
    : [
        { id: 1, channel: m.channels[0], to: m.channels[0] === 'email' ? 'amina@example.com' : m.channels[0] === 'sms' ? '2348012345678' : 'app', name: 'Amina Example', status: 'sent', error: '', alert_key: '', created_at: m.last_sent_at! },
        { id: 2, channel: m.channels[0], to: m.channels[0] === 'email' ? 'tunde@example.com' : m.channels[0] === 'sms' ? '2348098765432' : 'app', name: 'Tunde Example', status: 'failed', error: m.channels[0] === 'push' ? 'Device is no longer registered' : 'Number not reachable', alert_key: '', created_at: m.last_sent_at! },
        { id: 3, channel: m.channels[0], to: m.channels[0] === 'email' ? 'grace@example.com' : m.channels[0] === 'sms' ? '2348033334444' : 'app', name: 'Grace Example', status: 'sent', error: '', alert_key: '', created_at: m.last_sent_at! },
      ];

let templates: Template[] = [
  { id: 't1', name: 'Go online - rush hour', channel: 'push', subject: 'Riders are waiting', body: 'Hi {first_name}, rush hour is starting in {state}. Go online to get trips.', created_by: 'Amina Example', updated_at: ago(200) },
  { id: 't2', name: 'Document reminder', channel: 'sms', subject: '', body: 'Sabi Ride: Hi {first_name}, please re-upload your documents in the driver app so we can finish your check.', created_by: 'Tunde Example', updated_at: ago(90) },
  { id: 't3', name: 'Welcome back', channel: 'email', subject: 'We miss you, {first_name}', body: 'Hi {first_name},\n\nIt has been a while! Your next ride is waiting - open the app and book in seconds.\n\nSee you soon,\nSabi Ride', created_by: 'Amina Example', updated_at: ago(30) },
];

let rules: AlertRule[] = [
  {
    key: 'ride_request_drivers',
    label: 'Ride request: text drivers in the state',
    description: 'When a ride request has no driver after a few seconds, text and push every driver whose state matches the pickup - online or offline - so they can come online and accept it.',
    fill_ins: ['first_name', 'area', 'state', 'service'],
    enabled: true,
    settings: { delay_seconds: 10, cooldown_minutes: 20, channels: ['sms', 'push'], include_offline: true, max_drivers: 300 },
    content: {
      sms: { body: 'Sabi Ride: a passenger near {area} needs a ride now. Open the Sabi Driver app and go online to accept it.' },
      push: { title: 'Ride request near {area}', body: 'A passenger is waiting. Go online to accept the ride.' },
    },
    updated_by: null,
    updated_at: null,
    last_7_days: { sms: 1840, push: 1512 },
  },
  {
    key: 'ride_unanswered_ops',
    label: 'Unanswered ride: email the ops team',
    description: 'When a ride request times out with no driver, email the ops team the details.',
    fill_ins: ['passenger_name', 'passenger_phone', 'area', 'destination', 'state', 'service', 'waited_minutes'],
    enabled: true,
    settings: { emails: [] },
    content: { email: { subject: 'No driver found: {passenger_name} in {state}', body: 'A ride request timed out without a driver.\n\nPassenger: {passenger_name} ({passenger_phone})\nPickup: {area}\nDestination: {destination}\nService: {service}\nWaited: {waited_minutes} minutes\n\nOpen the admin panel to follow up.' } },
    updated_by: null,
    updated_at: null,
    resolved_emails: ['admin@example.com', 'tunde@example.com', 'grace@example.com'],
    last_7_days: { email: 57 },
  },
  {
    key: 'ride_unanswered_passenger',
    label: 'Unanswered ride: say sorry to the passenger',
    description: 'When a ride request times out with no driver, email the passenger an apology.',
    fill_ins: ['first_name', 'area', 'destination', 'service'],
    enabled: true,
    settings: {},
    content: { email: { subject: "Sorry, we couldn't find you a driver", body: "Hi {first_name},\n\nWe're sorry - no driver was free to take your ride from {area} just now. Please try again in a few minutes; more drivers come online all the time.\n\nThank you for riding with Sabi Ride." } },
    updated_by: null,
    updated_at: null,
    last_7_days: { email: 19 },
  },
  {
    key: 'daily_ops_summary',
    label: 'Daily summary for the ops team',
    description: "Every morning, email the ops team yesterday's unanswered requests and alert numbers.",
    fill_ins: [],
    enabled: true,
    settings: { emails: [], hour: 8 },
    content: {},
    updated_by: null,
    updated_at: null,
    resolved_emails: ['admin@example.com', 'tunde@example.com', 'grace@example.com'],
    last_7_days: { email: 21 },
  },
];

const unanswered: Unanswered[] = [
  { id: 4, passenger: 'Chidi Example', phone: '0803 000 1111', pickup: 'Admiralty Way, Lekki', destination: 'Ikoyi', state: 'Lagos', service: 'standard', waited_seconds: 600, created_at: ago(0.6) },
  { id: 3, passenger: 'Hauwa Example', phone: '0809 222 3333', pickup: 'Wuse 2, Abuja', destination: 'Garki', state: 'FCT', service: 'luxury', waited_seconds: 600, created_at: ago(3) },
  { id: 2, passenger: 'Ifeoma Example', phone: '0705 444 5555', pickup: 'Trans Amadi, Port Harcourt', destination: 'GRA Phase 2', state: 'Rivers', service: 'dispatch', waited_seconds: 600, created_at: ago(9) },
  { id: 1, passenger: 'Bayo Example', phone: '0812 666 7777', pickup: 'Bodija, Ibadan', destination: 'Dugbe', state: 'Oyo', service: 'standard', waited_seconds: 600, created_at: ago(26) },
];

const alertLog: Delivery[] = [
  { id: 11, channel: 'sms', to: '2348031112222', name: 'Kunle Example', status: 'sent', error: '', alert_key: 'ride_request_drivers', created_at: ago(0.62) },
  { id: 12, channel: 'push', to: 'app', name: 'Kunle Example', status: 'sent', error: '', alert_key: 'ride_request_drivers', created_at: ago(0.62) },
  { id: 13, channel: 'sms', to: '2348093334444', name: 'Sade Example', status: 'failed', error: 'Sendchamp said 400: invalid phone number', alert_key: 'ride_request_drivers', created_at: ago(0.62) },
  { id: 14, channel: 'email', to: 'tunde@example.com', name: null, status: 'sent', error: '', alert_key: 'ride_unanswered_ops', created_at: ago(0.6) },
  { id: 15, channel: 'email', to: 'chidi@example.com', name: 'Chidi Example', status: 'sent', error: '', alert_key: 'ride_unanswered_passenger', created_at: ago(0.6) },
];

const PEOPLE: Person[] = [
  { id: 'p1', name: 'Musa Example', email: 'musa.driver@example.com', phone: '08011112222', kind: 'driver' },
  { id: 'p2', name: 'Kunle Example', email: 'kunle@example.com', phone: '08031112222', kind: 'driver' },
  { id: 'p3', name: 'Chidi Example', email: 'chidi@example.com', phone: '08030001111', kind: 'passenger' },
  { id: 'p4', name: 'Hauwa Example', email: 'hauwa@example.com', phone: '08092223333', kind: 'passenger' },
  { id: 'p5', name: 'Sade Example', email: 'sade@example.com', phone: '08093334444', kind: 'driver' },
];

const countFor = (a: Audience): number => {
  const offline = a.online === 'offline' ? 0.55 : a.online === 'online' ? 0.45 : 1;
  const kind = a.driver_type === 'dispatch' ? 0.2 : a.driver_type === 'ride' ? 0.8 : 1;
  switch (a.type) {
    case 'all_drivers':
      return Math.round(1060 * offline * kind);
    case 'all_passengers':
      return Math.round(9480 * offline);
    case 'drivers_in_state':
      return Math.round((DRIVERS[a.state ?? ''] ?? 0) * offline * kind);
    case 'passengers_in_state':
      return Math.round((PASSENGERS[a.state ?? ''] ?? 0) * offline);
    case 'selected':
      return a.user_ids?.length ?? 0;
  }
};

const label = (a: Audience) => {
  const on = a.online === 'online' ? 'online ' : a.online === 'offline' ? 'offline ' : '';
  const k = a.driver_type === 'dispatch' ? 'dispatch ' : a.driver_type === 'ride' ? 'ride ' : '';
  const t = { all_drivers: `all ${on}${k}drivers`, all_passengers: `all ${on}passengers`, drivers_in_state: `${on}${k}drivers in ${a.state}`, passengers_in_state: `${on}passengers in ${a.state}`, selected: `${a.user_ids?.length ?? 0} selected people` }[a.type];
  return t[0].toUpperCase() + t.slice(1);
};

const withRights = async (m: Message) => {
  const p = await perms();
  const mine = m.created_by === p.me.name;
  return {
    ...m,
    is_mine: mine,
    can_approve: m.status === 'pending_approval' && p.approve && (!mine || !!p.me.isSuperuser),
    can_cancel: ['pending_approval', 'scheduled'].includes(m.status) && (mine || p.approve),
  };
};

export const messagingMock = {
  async summary(): Promise<Summary> {
    const p = await perms();
    return wait({
      waiting_approval: messages.filter((m) => m.status === 'pending_approval').length,
      scheduled: messages.filter((m) => m.status === 'scheduled').length,
      today: { push: { sent: 642, failed: 21, skipped: 0 }, sms: { sent: 318, failed: 6, skipped: 0 }, email: { sent: 44, failed: 0, skipped: 0 } },
      unanswered_today: 3,
      sms_ready: localStorage.getItem('sabi_mock_sms') !== 'off',
      drivers_without_state: 37,
      approval_threshold: 20,
      fill_ins: { first_name: "Recipient's first name", last_name: "Recipient's last name", full_name: "Recipient's full name", state: "Recipient's state" },
      can_approve: p.approve,
      can_send: p.send,
    });
  },
  async messages(status?: string) {
    let list = messages;
    if (status === 'active') list = list.filter((m) => ['pending_approval', 'scheduled', 'sending'].includes(m.status));
    else if (status) list = list.filter((m) => m.status === status);
    return wait(await Promise.all(list.map(withRights)));
  },
  async message(id: string) {
    const m = messages.find((x) => x.id === id);
    if (!m) return fail('Message not found.');
    return wait({ ...(await withRights(m)), deliveries: deliveries(m) });
  },
  async create(body: NewMessage) {
    if (!body.title.trim()) return fail('Give the message a name so you can find it later.');
    if (!body.channels.length) return fail('Choose at least one way to send: email, SMS or push.');
    const count = countFor(body.audience);
    if (!count) return fail('Nobody matches this audience yet.');
    const p = await perms();
    const needs = count > 20;
    const later = body.send_at && new Date(body.send_at).getTime() > Date.now() + 60_000;
    const m = base({
      title: body.title,
      channels: body.channels,
      audience: body.audience,
      audience_label: label(body.audience),
      content: body.content,
      repeat: body.repeat,
      send_at: body.send_at ?? null,
      next_run_at: body.send_at ?? new Date().toISOString(),
      recipient_count: count,
      needs_approval: needs,
      status: needs ? 'pending_approval' : later ? 'scheduled' : body.repeat !== 'none' ? 'scheduled' : 'sent',
      created_by: p.me.name,
      created_at: new Date().toISOString(),
      run_count: needs || later ? 0 : 1,
      last_sent_at: needs || later ? null : new Date().toISOString(),
      stats: needs || later ? {} : Object.fromEntries(body.channels.map((c) => [c, { sent: count, failed: 0, skipped: 0 }])),
    });
    messages = [m, ...messages];
    return wait(await withRights(m));
  },
  async action(id: string, action: 'approve' | 'reject' | 'cancel', note: string) {
    const m = messages.find((x) => x.id === id);
    if (!m) return fail('Message not found.');
    const p = await perms();
    if (action === 'approve') {
      const r = await withRights(m);
      if (!r.can_approve) return fail('Someone else with approval rights must approve your message.');
      Object.assign(m, { status: m.send_at && new Date(m.send_at).getTime() > Date.now() ? 'scheduled' : 'sent', approved_by: p.me.name, approved_at: new Date().toISOString(), decision_note: note });
      if (m.status === 'sent') Object.assign(m, { run_count: 1, last_sent_at: new Date().toISOString(), stats: Object.fromEntries(m.channels.map((c) => [c, { sent: m.recipient_count, failed: 0, skipped: 0 }])) });
    } else if (action === 'reject') {
      Object.assign(m, { status: 'rejected', approved_by: p.me.name, approved_at: new Date().toISOString(), decision_note: note });
    } else {
      Object.assign(m, { status: 'cancelled', decision_note: `Cancelled by ${p.me.name}` });
    }
    messages = [...messages];
    return wait(await withRights(m));
  },
  reach(a: Audience): Promise<Reach> {
    const total = countFor(a);
    return wait({ total, email: Math.round(total * 0.96), sms: Math.round(total * 0.99), push: Math.round(total * 0.81), label: label(a), needs_approval: total > 20, sample: ['Amina Example', 'Tunde Example', 'Grace Example'].slice(0, Math.min(3, total)) });
  },
  people: (q: string) => wait(PEOPLE.filter((p) => (p.name + p.email + p.phone).toLowerCase().includes(q.toLowerCase()))),
  states: (): Promise<StatesInfo> => wait({ states: STATES.map((name) => ({ name, drivers: DRIVERS[name] ?? 0, passengers: PASSENGERS[name] ?? 0 })), drivers_without_state: 37, passengers_without_state: 1204 }),
  test: (channels: Channel[]) => wait({ stats: Object.fromEntries(channels.map((c) => [c, { sent: 1, failed: 0, skipped: 0 }])), to: { email: 'admin@example.com', sms: '2348012345678', push: false } }),
  templates: () => wait(templates),
  saveTemplate(t: Partial<Template> & { name: string; channel: Channel; body: string }) {
    if (!t.name.trim()) return fail('Give the template a name.');
    if (!t.body.trim()) return fail('Write the message.');
    if (t.id) {
      const old = templates.find((x) => x.id === t.id)!;
      Object.assign(old, t, { updated_at: new Date().toISOString() });
      templates = [...templates];
      return wait(old);
    }
    const n: Template = { id: crypto.randomUUID(), subject: '', created_by: 'Preview Admin', updated_at: new Date().toISOString(), ...t };
    templates = [...templates, n].sort((a, b) => a.name.localeCompare(b.name));
    return wait(n);
  },
  deleteTemplate(id: string) {
    templates = templates.filter((t) => t.id !== id);
    return wait(undefined);
  },
  async alerts() {
    const p = await perms();
    return wait({ rules, can_edit: p.approve, sms_ready: localStorage.getItem('sabi_mock_sms') !== 'off' });
  },
  async saveAlert(key: string, body: { enabled?: boolean; settings?: AlertRule['settings']; content?: AlertRule['content'] }) {
    const p = await perms();
    if (!p.approve) return fail('Your role does not allow this.');
    const r = rules.find((x) => x.key === key)!;
    if (body.settings?.delay_seconds !== undefined && (body.settings.delay_seconds < 5 || body.settings.delay_seconds > 300)) return fail('Delay seconds must be between 5 and 300.');
    Object.assign(r, {
      enabled: body.enabled ?? r.enabled,
      settings: { ...r.settings, ...body.settings },
      content: body.content ? { ...r.content, ...body.content } : r.content,
      updated_by: p.me.name,
      updated_at: new Date().toISOString(),
    });
    rules = [...rules];
    return wait(r);
  },
  unanswered: () => wait(unanswered),
  alertDeliveries: (alert?: string) => wait(alert ? alertLog.filter((d) => d.alert_key === alert) : alertLog),
};
