import type { AccessLogEntry, CatalogGroup, Member, Role } from '../api/access';
import type { Admin } from '../types';

/**
 * In-memory stand-in for the roles/team API, for VITE_USE_MOCK_DATA=true.
 * Example people only. Set localStorage `sabi_mock_role` to a role name
 * (e.g. "Support") to preview the panel as that role.
 */

const CATALOG: CatalogGroup[] = [
  {
    group: 'Overview',
    permissions: [
      { key: 'overview.view', label: 'See the overview', description: 'Open the Overview page.', available: true },
      { key: 'finance.view', label: 'See money figures', description: 'Revenue, wallets, payments and subscriptions.', available: true },
      { key: 'data.export', label: 'Export data', description: 'Download figures as a spreadsheet file.', available: true },
    ],
  },
  {
    group: 'Live operations',
    permissions: [
      { key: 'live_map.view', label: 'See the live map', description: 'Online drivers and waiting ride requests.', available: true },
      { key: 'dispatch.assign', label: 'Assign drivers to rides', description: 'Send a waiting ride to a chosen driver.', available: true },
      { key: 'streams.view', label: 'Watch live streams', description: 'Video from rides in progress.', available: true },
    ],
  },
  {
    group: 'Records',
    permissions: [
      { key: 'rides.view', label: 'See rides', description: 'Every ride on record.', available: true },
      { key: 'drivers.view', label: 'See drivers', description: 'Driver names, phone numbers and status.', available: true },
      { key: 'passengers.view', label: 'See passengers', description: 'Passenger names and phone numbers.', available: true },
      { key: 'referrals.view', label: 'See referrals', description: 'Who referred whom.', available: true },
      { key: 'rides.manage', label: 'Manage rides and deliveries', description: 'Cancel rides, and mark deliveries delivered or cancelled.', available: true },
    ],
  },
  {
    group: 'Drivers and passengers',
    permissions: [
      { key: 'accounts.edit', label: 'Edit driver and passenger accounts', description: 'Change details and car information, switch accounts off or on, change driver type.', available: true },
      { key: 'drivers.verify', label: 'Review driver documents and identity checks', description: 'See document photos, NIN numbers and selfie identity checks; approve or reject drivers and change identity results.', available: true },
    ],
  },
  {
    group: 'Money',
    permissions: [
      { key: 'finance.manage', label: 'Manage money', description: 'Credit or debit wallets, approve large balance changes, edit subscription plans, and extend or give driver subscriptions.', available: true },
    ],
  },
  {
    group: 'Pricing & promotions',
    permissions: [
      { key: 'pricing.view', label: 'See pricing & promotions', description: 'Discounts, the online-time bonus, fare prices, pricing zones and referral settings.', available: true },
      { key: 'pricing.manage', label: 'Manage pricing & promotions', description: 'Create and change discounts, fares, pricing zones, the online-time bonus and referral points, and retry discount payments to drivers.', available: true },
    ],
  },
  {
    group: 'Team',
    permissions: [
      { key: 'team.manage', label: 'Manage roles and team', description: 'Create roles, add people, change or remove access.', available: true },
      { key: 'tasks.manage', label: 'Manage scheduled tasks', description: 'Switch the automatic background jobs on or off, or run one now.', available: true },
    ],
  },
  {
    group: 'Messages',
    permissions: [
      { key: 'messages.send', label: 'Send messages', description: 'Write and schedule emails, SMS and push notifications, and manage templates.', available: true },
      { key: 'messages.approve', label: 'Approve messages and alerts', description: 'Release messages going to many people, and change automatic alerts.', available: true },
    ],
  },
  {
    group: 'AI agents',
    permissions: [
      { key: 'agents.manage', label: 'Manage AI agents', description: "Create, change, schedule and chat with AI agents. Their messages still wait for someone with 'Approve messages'.", available: true },
    ],
  },
  {
    group: 'Testing',
    permissions: [
      { key: 'test_traffic.manage', label: 'Run test traffic', description: 'Staging only: make test accounts, run test rides, set test targets and wipe test data. Does nothing on a server without TEST_DATA_ENABLED.', available: true },
    ],
  },
];

const ALL = CATALOG.flatMap((g) => g.permissions.map((p) => p.key));

let roles: Role[] = [
  { id: 'r-owner', name: 'Owner', description: 'Full access to everything, including future features. Only superusers can give or take away this role.', is_owner: true, permissions: ALL, member_count: 2, can_manage: true },
  { id: 'r-finance', name: 'Finance', description: 'Sees the overview with money figures and can export them.', is_owner: false, permissions: ['overview.view', 'finance.view', 'data.export', 'rides.view'], member_count: 1, can_manage: true },
  { id: 'r-ops', name: 'Operations', description: 'Runs live operations: the map, dispatch, streams and records.', is_owner: false, permissions: ['overview.view', 'live_map.view', 'dispatch.assign', 'streams.view', 'rides.view', 'drivers.view', 'passengers.view', 'referrals.view', 'accounts.edit', 'drivers.verify', 'rides.manage', 'pricing.view'], member_count: 2, can_manage: true },
  { id: 'r-support', name: 'Support', description: 'Looks things up to help customers. Can view records only.', is_owner: false, permissions: ['rides.view', 'drivers.view', 'passengers.view', 'referrals.view'], member_count: 1, can_manage: true },
];

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const ref = (id: string) => {
  const r = roles.find((x) => x.id === id)!;
  return { id: r.id, name: r.name, is_owner: r.is_owner };
};

let team: Member[] = [
  { id: 'u1', name: 'Preview Admin', email: 'admin@example.com', is_superuser: true, active: true, role: ref('r-owner'), added_at: ago(2000), added_by: null, last_login: ago(0.2), is_you: true, can_manage: false },
  { id: 'u2', name: 'Amina Example', email: 'amina@example.com', is_superuser: false, active: true, role: ref('r-owner'), added_at: ago(1500), added_by: 'Preview Admin', last_login: ago(30), is_you: false, can_manage: true },
  { id: 'u3', name: 'Tunde Example', email: 'tunde@example.com', is_superuser: false, active: true, role: ref('r-ops'), added_at: ago(900), added_by: 'Preview Admin', last_login: ago(3), is_you: false, can_manage: true },
  { id: 'u4', name: 'Grace Example', email: 'grace@example.com', is_superuser: false, active: true, role: ref('r-ops'), added_at: ago(400), added_by: 'Amina Example', last_login: ago(50), is_you: false, can_manage: true },
  { id: 'u5', name: 'Musa Example', email: 'musa@example.com', is_superuser: false, active: true, role: ref('r-finance'), added_at: ago(300), added_by: 'Amina Example', last_login: ago(120), is_you: false, can_manage: true },
  { id: 'u6', name: 'Ngozi Example', email: 'ngozi@example.com', is_superuser: false, active: false, role: ref('r-support'), added_at: ago(200), added_by: 'Tunde Example', last_login: ago(400), is_you: false, can_manage: true },
];

let log: AccessLogEntry[] = [
  { id: 3, action: 'member.disabled', summary: 'Switched off access for Ngozi Example', actor: 'Amina Example', created_at: ago(26) },
  { id: 2, action: 'role.updated', summary: 'Edited role Finance', actor: 'Preview Admin', created_at: ago(70) },
  { id: 1, action: 'member.added', summary: 'Added Musa Example as Finance', actor: 'Amina Example', created_at: ago(300) },
];

const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (message: string) => Promise.reject({ response: { data: { message } } });
const record = (action: string, summary: string) => log.unshift({ id: log.length + 1, action, summary, actor: 'Preview Admin', created_at: new Date().toISOString() });
const recount = () => roles.forEach((r) => (r.member_count = team.filter((m) => m.role?.id === r.id).length));

export const mockApi = {
  me(): Promise<Admin> {
    const as = localStorage.getItem('sabi_mock_role');
    const role = as ? roles.find((r) => r.name === as) : null;
    if (role) return wait({ id: 'u9', name: `${role.name} Preview`, email: 'preview@example.com', isSuperuser: false, role: { id: role.id, name: role.name, is_owner: role.is_owner }, permissions: role.permissions });
    return wait({ id: 'u1', name: 'Preview Admin', email: 'admin@example.com', isSuperuser: true, role: ref('r-owner'), permissions: ALL });
  },
  catalog: () => wait(CATALOG),
  roles: () => (recount(), wait(roles)),
  saveRole(input: { id?: string; name: string; description: string; permissions: string[] }) {
    if (!input.name.trim()) return fail('Give the role a name.');
    if (roles.some((r) => r.name.toLowerCase() === input.name.trim().toLowerCase() && r.id !== input.id)) return fail('A role with that name already exists.');
    if (input.id) {
      const r = roles.find((x) => x.id === input.id)!;
      Object.assign(r, { name: input.name.trim(), description: input.description, permissions: r.is_owner ? ALL : input.permissions });
      record('role.updated', `Edited role ${r.name}`);
      return wait(r);
    }
    const r: Role = { id: `r-${Date.now()}`, name: input.name.trim(), description: input.description, is_owner: false, permissions: input.permissions, member_count: 0, can_manage: true };
    roles.push(r);
    record('role.created', `Created role ${r.name}`);
    return wait(r);
  },
  deleteRole(id: string) {
    const r = roles.find((x) => x.id === id);
    if (!r) return fail('Role not found.');
    if (r.is_owner) return fail('The Owner role cannot be deleted.');
    recount();
    if (r.member_count) return fail('Move everyone off this role before deleting it.');
    roles = roles.filter((x) => x.id !== id);
    record('role.deleted', `Deleted role ${r.name}`);
    return wait(undefined);
  },
  team: () => wait(team),
  addMember(body: { email: string; first_name: string; last_name: string; role_id: string }) {
    const email = body.email.trim().toLowerCase();
    if (!email.includes('@')) return fail('Enter a valid email address.');
    if (team.some((m) => m.email === email && m.active)) return fail('This person is already on the team. Change their role instead.');
    if (!body.first_name.trim()) return fail('Enter their first name - there is no Sabi account with this email yet.');
    const m: Member = {
      id: `u-${Date.now()}`,
      name: `${body.first_name} ${body.last_name}`.trim(),
      email,
      is_superuser: false,
      active: true,
      role: ref(body.role_id),
      added_at: new Date().toISOString(),
      added_by: 'Preview Admin',
      last_login: null,
      is_you: false,
      can_manage: true,
    };
    team.push(m);
    record('member.added', `Added ${m.name} as ${m.role!.name}`);
    return wait({ ...m, new_account: true, temporary_password: 'Kx7-pR2vQm9w' });
  },
  updateMember(id: string, body: { role_id?: string; active?: boolean }) {
    const m = team.find((x) => x.id === id);
    if (!m) return fail('Team member not found.');
    if (m.is_you) return fail('You cannot change your own access. Ask another team manager.');
    if (body.role_id && body.role_id !== m.role?.id) {
      const before = m.role?.name;
      m.role = ref(body.role_id);
      record('member.role_changed', `Changed ${m.name} from ${before} to ${m.role.name}`);
    }
    if (body.active !== undefined && body.active !== m.active) {
      m.active = body.active;
      record(body.active ? 'member.enabled' : 'member.disabled', `${body.active ? 'Switched on' : 'Switched off'} access for ${m.name}`);
    }
    team = [...team];
    return wait(m);
  },
  log: () => wait(log),
};
