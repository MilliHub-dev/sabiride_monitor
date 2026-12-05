import type { Paginated } from '../api/monitor';
import type { NotificationRecipient, NotificationRow, ScheduledTask } from '../api/system';
import { mockApi } from './access';

/** In-memory notification history and scheduled tasks for VITE_USE_MOCK_DATA=true. Example people only. */

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const wait = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 150));
const deny = () => Promise.reject({ response: { status: 403, data: { message: "You don't have permission to do that." } } });
const holds = async (...keys: string[]) => {
  const m = await mockApi.me();
  return !!m.isSuperuser || keys.some((k) => m.permissions?.includes(k));
};

function page<T>(rows: T[], p: Record<string, unknown>): Paginated<T> {
  const size = Number(p.page_size ?? 20);
  const n = Math.max(1, Number(p.page ?? 1));
  return { count: rows.length, page: n, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), results: rows.slice((n - 1) * size, n * size), facets: {} } as Paginated<T>;
}

const NOTES: NotificationRow[] = [
  { id: 41, message: 'Weekend promo: 20% off your next ride with code WEEKEND20', created_at: ago(3), recipients: 1840 },
  { id: 40, message: 'Your driver is on the way', created_at: ago(5), recipients: 1 },
  { id: 39, message: 'Heavy rain in Lekki: go online now, trips pay more', created_at: ago(26), recipients: 212 },
  { id: 38, message: 'Your subscription ends tomorrow. Renew to keep getting trips.', created_at: ago(30), recipients: 37 },
  { id: 37, message: 'Wallet credited with ₦2,000', created_at: ago(49), recipients: 1 },
  { id: 36, message: 'Welcome to Sabi Ride!', created_at: ago(120), recipients: 96 },
];

const NAMES = ['Ada', 'Bola', 'Kemi', 'Musa', 'Chidi', 'Ngozi', 'Tunde', 'Zainab', 'Femi', 'Amaka', 'Yusuf', 'Tola'];
const recipientsFor = (id: number): NotificationRecipient[] =>
  Array.from({ length: Math.min(NOTES.find((n) => n.id === id)?.recipients ?? 0, 24) }, (_, i) => {
    const first = NAMES[i % NAMES.length];
    const driver = i % 3 === 0;
    return { user_id: `u-n${id}-${i}`, full_name: `${first} Example`, email: `${first.toLowerCase()}${i}@example.com`, phone_number: `0803${String(1000000 + i * 37717).slice(0, 7)}`, driver_id: driver ? `d-n${i}` : null, passenger_id: driver ? null : `p-n${i}` };
  });

let TASKS: ScheduledTask[] = [
  { id: 1, name: 'accrue-driver-online-time', task: 'promotions.accrue_online_time', label: "Count drivers' online time and pay the online-time bonus", schedule: 'Every 10 minutes', enabled: true, one_off: false, last_run_at: ago(0.1), total_run_count: 4210, changed_at: ago(900), args: '[]', kwargs: '{}', known: true },
  { id: 2, name: 'celery.backend_cleanup', task: 'celery.backend_cleanup', label: 'Clear old task results', schedule: 'Every day at 04:00', enabled: true, one_off: false, last_run_at: ago(9), total_run_count: 180, changed_at: ago(4000), args: '[]', kwargs: '{}', known: true },
  { id: 3, name: 'messaging-daily-ops-summary', task: 'messaging.daily_ops_summary', label: 'Daily summary email to the team (checks hourly, sends once)', schedule: 'Every hour, on the hour', enabled: true, one_off: false, last_run_at: null, total_run_count: 0, changed_at: ago(1), args: '[]', kwargs: '{}', known: true },
  { id: 4, name: 'messaging-dispatch-due-messages', task: 'messaging.dispatch_due_messages', label: 'Send scheduled messages that are due', schedule: 'Every minute', enabled: true, one_off: false, last_run_at: null, total_run_count: 0, changed_at: ago(1), args: '[]', kwargs: '{}', known: true },
  { id: 5, name: 'reset-drivers-subscriptions-after-24-hrs', task: 'common.tasks.reset_drivers_subscription_task', label: 'Mark expired driver plans as ended', schedule: 'Every day at 00:00', enabled: true, one_off: false, last_run_at: null, total_run_count: 0, changed_at: ago(1), args: '[]', kwargs: '{}', known: true },
  { id: 6, name: 'retry-discount-settlements', task: 'promotions.retry_failed_settlements', label: 'Pay drivers discounts still owed on finished trips', schedule: 'Every 15 minutes', enabled: true, one_off: false, last_run_at: ago(0.2), total_run_count: 2805, changed_at: ago(900), args: '[]', kwargs: '{}', known: true },
  { id: 7, name: 'old-subscription-reset', task: 'commons.tasks.reset_drivers_subscription_task', label: 'old-subscription-reset', schedule: 'Every day at 00:00', enabled: false, one_off: false, last_run_at: null, total_run_count: 0, changed_at: ago(9000), args: '[]', kwargs: '{}', known: false },
];

export const systemMock = {
  async notifications(p: Record<string, unknown>) {
    if (!(await holds('messages.send', 'messages.approve'))) return deny();
    const q = String(p.search ?? '').toLowerCase();
    return wait(page(NOTES.filter((n) => !q || n.message.toLowerCase().includes(q)), p));
  },
  async recipients(id: number, p: Record<string, unknown>) {
    if (!(await holds('messages.send', 'messages.approve'))) return deny();
    const n = NOTES.find((x) => x.id === id);
    if (!n) return Promise.reject({ response: { status: 404, data: { message: 'Notification not found.' } } });
    const q = String(p.search ?? '').toLowerCase();
    const rows = recipientsFor(id).filter((r) => !q || `${r.full_name} ${r.email} ${r.phone_number}`.toLowerCase().includes(q));
    return wait({ ...page(rows, p), notification: { id: n.id, message: n.message, created_at: n.created_at } });
  },
  async tasks() {
    if (!(await holds('tasks.manage'))) return deny();
    return wait({ results: TASKS, checked_names: true });
  },
  async switchTask(id: number, enabled: boolean) {
    if (!(await holds('tasks.manage'))) return deny();
    TASKS = TASKS.map((t) => (t.id === id ? { ...t, enabled, changed_at: new Date().toISOString() } : t));
    return wait(TASKS.find((t) => t.id === id) as ScheduledTask);
  },
  async runTask(id: number) {
    if (!(await holds('tasks.manage'))) return deny();
    const t = TASKS.find((x) => x.id === id);
    if (t && t.known === false) return Promise.reject({ response: { status: 400, data: { message: `'${t.task}' isn't a task the server knows, so it can't run. Its name needs fixing in the code.` } } });
    return wait({ queued: true, id: 'mock-run' });
  },
};
