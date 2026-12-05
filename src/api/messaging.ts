import client from './client';

/**
 * Messages, templates and automatic alerts: /api/v1/admin/messaging/…
 * Sendchamp sends SMS; email goes out through the server's normal mail account.
 */

export type Channel = 'email' | 'sms' | 'push';
export const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'push', label: 'Push notification' },
  { key: 'sms', label: 'SMS' },
  { key: 'email', label: 'Email' },
];

export interface Content {
  email?: { subject: string; body: string };
  sms?: { body: string };
  push?: { title: string; body: string };
}

export type AudienceType = 'all_drivers' | 'drivers_in_state' | 'all_passengers' | 'passengers_in_state' | 'selected';
export interface Audience {
  type: AudienceType;
  online?: 'any' | 'online' | 'offline';
  driver_type?: 'any' | 'ride' | 'dispatch';
  state?: string;
  user_ids?: string[];
}

export type ChannelStats = Partial<Record<Channel, { sent: number; failed: number; skipped: number }>>;

export type MessageStatus = 'pending_approval' | 'scheduled' | 'sending' | 'sent' | 'failed' | 'cancelled' | 'rejected';
export type Repeat = 'none' | 'daily' | 'weekly';

export interface Message {
  id: string;
  title: string;
  channels: Channel[];
  audience: Audience;
  audience_label: string;
  content: Content;
  status: MessageStatus;
  repeat: Repeat;
  send_at: string | null;
  next_run_at: string | null;
  recipient_count: number;
  needs_approval: boolean;
  source: string;
  created_by: string | null;
  created_at: string;
  approved_by: string | null;
  approved_at: string | null;
  decision_note: string;
  run_count: number;
  last_sent_at: string | null;
  stats: ChannelStats;
  last_error: string;
  can_approve: boolean;
  can_cancel: boolean;
  is_mine: boolean;
  deliveries?: Delivery[];
}

export interface Delivery {
  id: number;
  channel: Channel;
  to: string;
  name: string | null;
  status: 'sent' | 'failed';
  error: string;
  alert_key: string;
  created_at: string;
}

export interface Summary {
  waiting_approval: number;
  scheduled: number;
  today: ChannelStats;
  unanswered_today: number;
  sms_ready: boolean;
  drivers_without_state: number | null;
  approval_threshold: number;
  fill_ins: Record<string, string>;
  can_approve: boolean;
  can_send: boolean;
}

export interface Reach {
  total: number;
  email: number;
  sms: number;
  push: number;
  label: string;
  needs_approval: boolean;
  sample: string[];
}

export interface Person {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  kind: 'driver' | 'passenger' | 'other';
}

export interface StatesInfo {
  states: { name: string; drivers: number; passengers: number }[];
  drivers_without_state: number;
  passengers_without_state: number;
}

export interface Template {
  id: string;
  name: string;
  channel: Channel;
  subject: string;
  body: string;
  created_by: string | null;
  updated_at: string;
}

export interface AlertRule {
  key: string;
  label: string;
  description: string;
  fill_ins: string[];
  enabled: boolean;
  settings: {
    delay_seconds?: number;
    cooldown_minutes?: number;
    channels?: ('sms' | 'push')[];
    include_offline?: boolean;
    max_drivers?: number;
    emails?: string[];
    hour?: number;
  };
  content: Content;
  updated_by: string | null;
  updated_at: string | null;
  resolved_emails?: string[];
  last_7_days: Partial<Record<Channel, number>>;
}

export interface Unanswered {
  id: number;
  passenger: string;
  phone: string;
  pickup: string;
  destination: string;
  state: string;
  service: string;
  waited_seconds: number;
  created_at: string;
}

export interface NewMessage {
  title: string;
  channels: Channel[];
  audience: Audience;
  content: Content;
  send_at?: string | null;
  repeat: Repeat;
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/messaging')).messagingMock;
const BASE = '/api/v1/admin/messaging';

export const getSummary = async (): Promise<Summary> => (USE_MOCK ? (await mock()).summary() : (await client.get(`${BASE}/summary/`)).data);

export const getMessages = async (status?: string): Promise<Message[]> =>
  USE_MOCK ? (await mock()).messages(status) : (await client.get(`${BASE}/messages/`, { params: status ? { status } : {} })).data;

export const getMessage = async (id: string): Promise<Message> => (USE_MOCK ? (await mock()).message(id) : (await client.get(`${BASE}/messages/${id}/`)).data);

export const createMessage = async (body: NewMessage): Promise<Message> => (USE_MOCK ? (await mock()).create(body) : (await client.post(`${BASE}/messages/`, body)).data);

export const messageAction = async (id: string, action: 'approve' | 'reject' | 'cancel', note = ''): Promise<Message> =>
  USE_MOCK ? (await mock()).action(id, action, note) : (await client.post(`${BASE}/messages/${id}/${action}/`, { note })).data;

export const previewAudience = async (audience: Audience): Promise<Reach> =>
  USE_MOCK ? (await mock()).reach(audience) : (await client.post(`${BASE}/audience/`, { audience })).data;

export const searchPeople = async (q: string): Promise<Person[]> =>
  USE_MOCK ? (await mock()).people(q) : (await client.get(`${BASE}/people/`, { params: { q } })).data;

export const getStates = async (): Promise<StatesInfo> => (USE_MOCK ? (await mock()).states() : (await client.get(`${BASE}/states/`)).data);

export const testSend = async (channels: Channel[], content: Content): Promise<{ stats: ChannelStats; to: { email: string; sms: string; push: boolean } }> =>
  USE_MOCK ? (await mock()).test(channels) : (await client.post(`${BASE}/test/`, { channels, content })).data;

export const getTemplates = async (): Promise<Template[]> => (USE_MOCK ? (await mock()).templates() : (await client.get(`${BASE}/templates/`)).data);

export const saveTemplate = async (t: Partial<Template> & { name: string; channel: Channel; body: string }): Promise<Template> => {
  if (USE_MOCK) return (await mock()).saveTemplate(t);
  return t.id ? (await client.patch(`${BASE}/templates/${t.id}/`, t)).data : (await client.post(`${BASE}/templates/`, t)).data;
};

export const deleteTemplate = async (id: string): Promise<void> => {
  if (USE_MOCK) return (await mock()).deleteTemplate(id);
  await client.delete(`${BASE}/templates/${id}/`);
};

export const getAlerts = async (): Promise<{ rules: AlertRule[]; can_edit: boolean; sms_ready: boolean }> =>
  USE_MOCK ? (await mock()).alerts() : (await client.get(`${BASE}/alerts/`)).data;

export const saveAlert = async (key: string, body: { enabled?: boolean; settings?: AlertRule['settings']; content?: Content; reset_content?: boolean }): Promise<AlertRule> =>
  USE_MOCK ? (await mock()).saveAlert(key, body) : (await client.patch(`${BASE}/alerts/${key}/`, body)).data;

export const getUnanswered = async (): Promise<Unanswered[]> => (USE_MOCK ? (await mock()).unanswered() : (await client.get(`${BASE}/alerts/unanswered/`)).data);

export const getAlertDeliveries = async (alert?: string): Promise<Delivery[]> =>
  USE_MOCK ? (await mock()).alertDeliveries(alert) : (await client.get(`${BASE}/alerts/deliveries/`, { params: alert ? { alert } : {} })).data;

/** Fill-ins replaced with example values, for previews. */
export const EXAMPLE_VALUES: Record<string, string> = {
  first_name: 'Amina',
  last_name: 'Bello',
  full_name: 'Amina Bello',
  state: 'Lagos',
  area: 'Allen Avenue, Ikeja',
  destination: 'Lekki Phase 1',
  service: 'standard',
  passenger_name: 'Amina Bello',
  passenger_phone: '0801 234 5678',
  waited_minutes: '10',
};

export const fillExample = (text: string) => text.replace(/\{(\w+)\}/g, (m, k) => EXAMPLE_VALUES[k] ?? m);

/** SMS are billed per 160 characters (153 per part once split). */
export const smsParts = (text: string) => (text.length <= 160 ? 1 : Math.ceil(text.length / 153));
