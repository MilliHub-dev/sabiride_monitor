import client from './client';
import type { Paginated } from './monitor';

/** Test traffic. /api/v1/admin/test-traffic/… */

export type City = 'abuja' | 'uyo';
export type Outcome = 'queued' | 'running' | 'completed' | 'cancelled' | 'no_driver' | 'failed';
export type Period = 'today' | '7d' | '30d';

export interface TrafficSettings {
  running: boolean;
  rides_per_day: number;
  rides_per_week: number;
  rides_per_month: number;
  abuja_percent: number;
  female_percent: number;
  start_hour: number;
  end_hour: number;
  drivers_per_city: number;
  passengers_per_city: number;
  cancel_percent: number;
  no_driver_percent: number;
  wallet_percent: number;
  max_parallel: number;
  updated_at: string | null;
}

export type SettingsInput = Partial<Omit<TrafficSettings, 'running' | 'updated_at'>>;

export interface Counts {
  driver: number;
  passenger: number;
  women: number;
  men: number;
}

export interface TrafficStatus {
  running: boolean;
  worker_alive: boolean;
  address_known: boolean;
  heartbeat_at: string | null;
  last_error: string;
  queued: number;
  in_progress: number;
  progress: Record<'today' | 'week' | 'month', { done: number; target: number }>;
  today_target_now: number;
  accounts: Record<City, Counts>;
  settings: TrafficSettings;
  cities: City[];
}

export interface Step {
  name: string;
  label?: string;
  ms: number;
  ok: boolean;
  note?: string;
}

export interface SimRide {
  id: string;
  city: City;
  planned: 'completed' | 'cancelled' | 'no_driver';
  outcome: Outcome;
  payment: '' | 'wallet' | 'cash';
  fare: string | null;
  distance_km: number | null;
  pickup: string;
  destination: string;
  ride_id: string;
  passenger: { name: string; gender: string } | null;
  driver: { name: string; gender: string } | null;
  total_ms: number | null;
  error: string;
  trigger: 'schedule' | 'manual' | 'agent';
  started_at: string | null;
  finished_at: string | null;
  step_count: number;
  steps?: Step[];
}

export interface LatencyRow {
  step: string;
  label: string;
  count: number;
  failed: number;
  p50_ms: number | null;
  p95_ms: number | null;
  max_ms: number | null;
}

export interface Latency {
  period: Period;
  city: City | null;
  steps: LatencyRow[];
  summary: {
    outcomes: Partial<Record<Outcome, number>>;
    cities: Partial<Record<City, Partial<Record<Outcome, number>>>>;
    money: Partial<Record<'wallet' | 'cash', { rides: number; amount: string }>>;
    daily_fees?: { count: number; amount: string };
    success_rate: number | null;
  };
}

export const OUTCOME: Record<Outcome, { label: string; tone: 'grey' | 'green' | 'red' | 'amber' | 'blue' }> = {
  queued: { label: 'Waiting', tone: 'grey' },
  running: { label: 'Running', tone: 'blue' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Passenger declined', tone: 'amber' },
  no_driver: { label: 'No driver', tone: 'amber' },
  failed: { label: 'Failed', tone: 'red' },
};
export const CITY: Record<City, string> = { abuja: 'Abuja', uyo: 'Uyo' };

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/testTraffic')).testTrafficMock;
const T = '/api/v1/admin/test-traffic';

/** The addresses this panel talks to; test rides go through the same ones. */
const addresses = () => ({ api_base: String(client.defaults.baseURL ?? ''), ws_base: String(import.meta.env.VITE_WS_URL ?? '') });

export const getTrafficStatus = async (): Promise<TrafficStatus> => (USE_MOCK ? (await mock()).status() : (await client.get(`${T}/`)).data);
export const saveTrafficSettings = async (body: SettingsInput): Promise<TrafficSettings> => (USE_MOCK ? (await mock()).save(body) : (await client.patch(`${T}/settings/`, body)).data);
export const startTraffic = async (): Promise<{ running: boolean; worker_alive: boolean }> => (USE_MOCK ? (await mock()).setRunning(true) : (await client.post(`${T}/start/`, addresses())).data);
export const stopTraffic = async (): Promise<{ running: boolean }> => (USE_MOCK ? (await mock()).setRunning(false) : (await client.post(`${T}/stop/`)).data);
export const queueRides = async (body: { count: number; city?: City; outcome?: string }): Promise<{ rides: SimRide[]; worker_alive: boolean }> =>
  USE_MOCK ? (await mock()).queue(body) : (await client.post(`${T}/rides/`, { ...body, ...addresses() })).data;
export const getSimRides = async (params: Record<string, string | number>): Promise<Paginated<SimRide>> =>
  USE_MOCK ? (await mock()).rides(params) : (await client.get(`${T}/rides/`, { params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== 'all')) })).data;
export const getSimRide = async (id: string): Promise<SimRide> => (USE_MOCK ? (await mock()).ride(id) : (await client.get(`${T}/rides/${id}/`)).data);
export const getLatency = async (period: Period, city?: City | ''): Promise<Latency> =>
  USE_MOCK ? (await mock()).latency(period) : (await client.get(`${T}/latency/`, { params: { period, ...(city ? { city } : {}) } })).data;
export const fillAccounts = async (): Promise<{ made: { driver: number; passenger: number } }> => (USE_MOCK ? (await mock()).fill() : (await client.post(`${T}/accounts/fill/`)).data);
export const wipeTestData = async (): Promise<{ accounts: number; test_rides: number }> => (USE_MOCK ? (await mock()).wipe() : (await client.post(`${T}/wipe/`, { confirm: 'WIPE' })).data);
