import type { AxiosResponse } from 'axios';
import client from './client';
import type { Paginated } from './monitor';

/** In-app notification history and scheduled tasks. /api/v1/admin/system/… */

export interface NotificationRow {
  id: number;
  message: string;
  created_at: string | null;
  recipients: number;
}

export interface NotificationRecipient {
  user_id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  driver_id: string | null;
  passenger_id: string | null;
}

export interface ScheduledTask {
  id: number;
  name: string;
  task: string;
  label: string;
  schedule: string;
  enabled: boolean;
  one_off: boolean;
  last_run_at: string | null;
  total_run_count: number;
  changed_at: string | null;
  args: string;
  kwargs: string;
  /** false: the name matches no task in the code, so every run fails. null: couldn't check. */
  known: boolean | null;
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/system')).systemMock;
const S = '/api/v1/admin/system';

const clean = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'));

export const getNotifications = async (params: Record<string, string | number>) =>
  (USE_MOCK ? { data: await (await mock()).notifications(clean(params)) } : await client.get<Paginated<NotificationRow>>(`${S}/notifications/`, { params: clean(params) })) as AxiosResponse<Paginated<NotificationRow>>;

export type RecipientsPage = Paginated<NotificationRecipient> & { notification: Omit<NotificationRow, 'recipients'> };
export const getNotificationRecipients = (id: number) => async (params: Record<string, string | number>) =>
  (USE_MOCK ? { data: await (await mock()).recipients(id, clean(params)) } : await client.get<RecipientsPage>(`${S}/notifications/${id}/`, { params: clean(params) })) as AxiosResponse<RecipientsPage>;

export const getTasks = async (): Promise<{ results: ScheduledTask[]; checked_names: boolean }> => (USE_MOCK ? (await mock()).tasks() : (await client.get(`${S}/tasks/`)).data);
export const switchTask = async (id: number, enabled: boolean): Promise<ScheduledTask> => (USE_MOCK ? (await mock()).switchTask(id, enabled) : (await client.patch(`${S}/tasks/${id}/`, { enabled })).data);
export const runTask = async (id: number): Promise<{ queued: boolean; id: string }> => (USE_MOCK ? (await mock()).runTask(id) : (await client.post(`${S}/tasks/${id}/run/`)).data);
