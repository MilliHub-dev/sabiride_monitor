import type { AxiosResponse } from 'axios';
import client from './client';
import type { Paginated } from './monitor';

/**
 * Driver and passenger profiles, account changes and document checks.
 * /api/v1/admin/drivers/<id>/…, /passengers/<id>/, /verifications/
 */

export interface Account {
  user_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  gender: string;
  address: string | null;
  state: string | null;
  state_standard: string | null;
  country: string | null;
  is_active: boolean;
  is_staff: boolean;
  active_profile_type: string;
  total_points: number;
  joined: string | null;
  last_login: string | null;
  identity_checked: boolean;
  /** The selfie check, shown only to people who review identity checks. */
  identity?: IdentityCheck | null;
  /** Modes this person can be switched to (the profiles they have). */
  app_modes?: AppMode[];
  /** Latest in-app notifications, as their app shows them. */
  inbox?: { message: string; created_at: string | null }[];
  can_edit: boolean;
}

export type AppMode = 'driver' | 'passenger' | 'staff';
export const APP_MODE: Record<string, string> = { driver: 'Driver', passenger: 'Passenger', staff: 'Team', none: 'Not chosen yet', admin: 'Admin' };

export interface IdentityCheck {
  id: string;
  is_verified: boolean;
  reason: string;
  mode: string;
  reference: string;
  selfie_url: string | null;
  verification_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface IdentityRow extends IdentityCheck {
  user: { id: string; full_name: string; email: string; phone_number: string | null; state: string | null; driver_id: string | null; passenger_id: string | null };
}

export type VerificationStatus = 'not_submitted' | 'pending' | 'approved' | 'rejected';

export interface Verification {
  status: VerificationStatus;
  comment: string | null;
  submitted_at: string | null;
  updated_at: string | null;
  id_type: string | null;
}

export interface Car {
  driver_license_number: string;
  driver_license_expiry: string;
  vehicle_manufacturer: string;
  vehicle_model: string;
  vehicle_year: string;
  vehicle_color: string;
  total_seats: number | null;
  plate_number: string | null;
  registered_on?: string | null;
}

export interface RideCounts {
  total: number;
  completed: number;
  cancelled: number;
  last_ride_at: string | null;
}

export interface RecentMessage {
  channel: 'email' | 'sms' | 'push';
  status: 'sent' | 'failed';
  error: string;
  what: string;
  created_at: string;
}

export interface DriverProfile {
  driver_id: string;
  account: Account;
  driver_type: number;
  is_online: boolean;
  has_push: boolean;
  rating_score: number | null;
  date_joined: string | null;
  car: Car | null;
  verification: Verification;
  subscriptions: { plan: string; plan_type: string; price: number | null; start: string; end: string; is_active: boolean }[];
  rides: RideCounts | null;
  messages: RecentMessage[];
  can_verify: boolean;
}

export interface PassengerProfile {
  passenger_id: string;
  account: Account;
  is_online: boolean;
  has_push: boolean;
  created_at: string | null;
  rides: RideCounts | null;
  messages: RecentMessage[];
}

export interface Documents extends Verification {
  nin: string;
  documents: { key: string; label: string; url: string | null; error: string | null }[];
  link_minutes: number;
}

export interface VerificationRow extends Verification {
  driver_id: string;
  name: string;
  email: string;
  phone_number: string | null;
  state: string | null;
  driver_type: number;
  documents_sent: number;
}

export interface VerificationPage {
  count: number;
  page: number;
  total_pages: number;
  counts: { pending: number; approved: number; rejected: number };
  results: VerificationRow[];
}

export type AccountChanges = Partial<Pick<Account, 'first_name' | 'last_name' | 'phone_number' | 'gender' | 'address' | 'state' | 'country' | 'is_active'>> & { driver_type?: number };

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/accounts')).accountsMock;
const A = '/api/v1/admin';

export const getDriver = async (id: string): Promise<DriverProfile> => (USE_MOCK ? (await mock()).driver(id) : (await client.get(`${A}/drivers/${id}/`)).data);
export const updateDriver = async (id: string, body: AccountChanges): Promise<DriverProfile> =>
  USE_MOCK ? (await mock()).updateDriver(id, body) : (await client.patch(`${A}/drivers/${id}/`, body)).data;
export const updateCar = async (id: string, body: Partial<Car>): Promise<DriverProfile> =>
  USE_MOCK ? (await mock()).updateCar(id, body) : (await client.patch(`${A}/drivers/${id}/car/`, body)).data;
export const getDocuments = async (id: string): Promise<Documents> => (USE_MOCK ? (await mock()).documents(id) : (await client.get(`${A}/drivers/${id}/documents/`)).data);
export const decideVerification = async (id: string, decision: 'approve' | 'reject', reason: string): Promise<Verification> =>
  USE_MOCK ? (await mock()).decide(id, decision, reason) : (await client.post(`${A}/drivers/${id}/verification/`, { decision, reason })).data;
export const getVerifications = async (params: { status: string; search?: string; page?: number }): Promise<VerificationPage> =>
  USE_MOCK ? (await mock()).verifications(params) : (await client.get(`${A}/verifications/`, { params })).data;
export const getPassenger = async (id: string): Promise<PassengerProfile> => (USE_MOCK ? (await mock()).passenger(id) : (await client.get(`${A}/passengers/${id}/`)).data);
export const updatePassenger = async (id: string, body: AccountChanges): Promise<PassengerProfile> =>
  USE_MOCK ? (await mock()).updatePassenger(id, body) : (await client.patch(`${A}/passengers/${id}/`, body)).data;

export const getIdentityChecks = async (params: Record<string, string | number>) =>
  (USE_MOCK
    ? { data: await (await mock()).identities(params) }
    : await client.get<Paginated<IdentityRow> & { counts: { passed: number; not_passed: number } }>(`${A}/identity-checks/`, { params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== 'all')) })) as AxiosResponse<Paginated<IdentityRow> & { counts: { passed: number; not_passed: number } }>;
export const decideIdentity = async (id: string, verified: boolean, reason: string): Promise<IdentityRow> =>
  USE_MOCK ? (await mock()).decideIdentity(id, verified, reason) : (await client.post(`${A}/identity-checks/${id}/`, { verified, reason })).data;
export const setAppMode = async (userId: string, mode: AppMode): Promise<{ active_profile_type: string; app_modes: AppMode[] }> =>
  USE_MOCK ? (await mock()).setAppMode(userId, mode) : (await client.post(`${A}/users/${userId}/app-mode/`, { mode })).data;

export const NIGERIA_STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
