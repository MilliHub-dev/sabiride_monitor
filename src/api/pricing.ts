import type { AxiosResponse } from 'axios';
import client from './client';
import type { Paginated } from './monitor';

/**
 * Pricing & promotions: discounts, the online-time bonus, fare prices,
 * pricing zones and referral points. /api/v1/admin/pricing/…
 */

export interface PersonLite {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
}

export type DiscountType = 'percentage' | 'fixed_amount';
export type Eligibility = 'first_ride' | 'new_user' | 'all_rides';
export type ServiceType = 'standard' | 'shared' | 'group' | 'dispatch' | 'luxury';

export interface Campaign {
  id: string;
  name: string;
  code: string | null;
  description: string;
  auto_apply: boolean;
  priority: number;
  discount_type: DiscountType;
  value: number;
  display_value: string;
  max_discount_amount: number | null;
  min_fare_amount: number;
  service_types: ServiceType[];
  eligibility: Eligibility;
  new_user_days: number;
  max_uses_per_user: number;
  max_uses_total: number | null;
  total_budget: number | null;
  budget_spent: number;
  budget_remaining: number | null;
  times_redeemed: number;
  unique_users: number | null;
  settled_total: number;
  valid_from: string;
  valid_to: string | null;
  is_active: boolean;
  is_live: boolean;
  not_live_reason: string | null;
  created_at: string;
  updated_at: string;
  counts?: Record<string, number>;
}

export type CampaignInput = Partial<Omit<Campaign, 'id' | 'display_value' | 'budget_spent' | 'budget_remaining' | 'times_redeemed' | 'unique_users' | 'settled_total' | 'is_live' | 'not_live_reason' | 'created_at' | 'updated_at' | 'counts'>>;

export type RedemptionStatus = 'applied' | 'settled' | 'reversed' | 'failed';

export interface Redemption {
  id: string;
  created_at: string;
  campaign: { id: string; name: string; code: string | null };
  passenger: PersonLite | null;
  driver: PersonLite | null;
  ride_id: string | null;
  gross_amount: number;
  discount_amount: number;
  payable_amount: number;
  status: RedemptionStatus;
  settled_at: string | null;
  failure_reason: string;
  trip_finished: boolean;
  can_retry: boolean;
}

export interface PricingSummary {
  campaigns_live: number;
  campaigns_total: number;
  discounts_waiting: number;
  online_bonus_on: boolean;
  zones_active: number;
  zones_total: number;
  referrals_on: boolean;
}

export interface BonusSettings {
  amount: number;
  period_hours: number;
  max_payments_per_driver_per_day: number;
  is_active: boolean;
  updated_at: string | null;
}

export interface OnlineBonus {
  settings: BonusSettings;
  totals: { total_paid: number; payments_made: number; drivers: number; close_to_payment: number };
  company: { email: string; balance: number | null } | null;
}

export interface Accrual {
  id: number;
  driver: PersonLite;
  driver_id: string;
  accrued_hours: number;
  progress: number;
  lifetime_hours: number;
  total_paid: number;
  payments_made: number;
  last_sampled_at: string | null;
  last_paid_at: string | null;
}

export interface Fare {
  id: string;
  fare_title: string;
  updated_at: string;
  base_charge: number;
  cost_per_km: number;
  cost_per_min: number;
  service_fee: number;
  minimum_fare: number;
  maximum_fare: number;
  driver_debt_floor: number;
  standard_multiplier: number;
  shared_multiplier: number;
  group_multiplier: number;
  dispatch_multiplier: number;
  luxury_multiplier: number;
  peak_hour_multiplier: number;
}

export type ZoneType = 'airport' | 'prime' | 'corridor' | 'surge' | 'special';
export type ZoneTrigger = 'pickup' | 'dropoff' | 'either' | 'both';
export type LngLat = [number, number];

export interface Zone {
  id: string;
  name: string;
  zone_type: ZoneType;
  trigger: ZoneTrigger;
  multiplier: number;
  fixed_surcharge: number;
  priority: number;
  is_active: boolean;
  points: LngLat[];
  created_at: string;
  updated_at: string;
}

export interface ReferralSettings {
  id: string;
  signup_points_for_referrer: number;
  signup_points_for_referred: number;
  first_ride_points_for_referrer: number;
  first_ride_points_for_referred: number;
  max_referrals_per_month: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReferralState {
  settings: ReferralSettings;
  unused_copies: ReferralSettings[];
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/pricing')).pricingMock;
const P = '/api/v1/admin/pricing';

const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'));

const list = <T, X = object>(path: string, mockName: 'campaigns' | 'redemptions' | 'accruals') =>
  async (params: Record<string, string | number>) =>
    (USE_MOCK
      ? { data: await ((await mock())[mockName] as unknown as (p: Record<string, unknown>) => Promise<Paginated<T> & X>)(clean(params)) }
      : await client.get<Paginated<T> & X>(`${P}/${path}/`, { params: clean(params) })) as AxiosResponse<Paginated<T> & X>;

export const getPricingSummary = async (): Promise<PricingSummary> => (USE_MOCK ? (await mock()).summary() : (await client.get(`${P}/summary/`)).data);

export const getCampaigns = list<Campaign>('campaigns', 'campaigns');
export const getCampaign = async (id: string): Promise<Campaign> => (USE_MOCK ? (await mock()).campaign(id) : (await client.get(`${P}/campaigns/${id}/`)).data);
export const createCampaign = async (body: CampaignInput): Promise<Campaign> => (USE_MOCK ? (await mock()).createCampaign(body) : (await client.post(`${P}/campaigns/`, body)).data);
export const updateCampaign = async (id: string, body: CampaignInput): Promise<Campaign> =>
  USE_MOCK ? (await mock()).updateCampaign(id, body) : (await client.patch(`${P}/campaigns/${id}/`, body)).data;

export const getRedemptions = list<Redemption, { counts: Record<string, number> }>('redemptions', 'redemptions');
export const retryRedemptions = async (ids?: string[]): Promise<{ queued: number; skipped: { id: string; reason: string }[] }> =>
  USE_MOCK ? (await mock()).retry(ids) : (await client.post(`${P}/redemptions/retry/`, ids ? { ids } : {})).data;

export const getOnlineBonus = async (): Promise<OnlineBonus> => (USE_MOCK ? (await mock()).bonus() : (await client.get(`${P}/online-bonus/`)).data);
export const saveOnlineBonus = async (body: Partial<BonusSettings>): Promise<Pick<OnlineBonus, 'settings' | 'company'>> =>
  USE_MOCK ? (await mock()).saveBonus(body) : (await client.put(`${P}/online-bonus/`, body)).data;
export const getAccruals = list<Accrual>('online-bonus/drivers', 'accruals');

export const getFare = async (): Promise<{ fare: Fare | null; other_rows: number }> => (USE_MOCK ? (await mock()).fare() : (await client.get(`${P}/fares/`)).data);
export const saveFare = async (body: Partial<Fare>): Promise<{ fare: Fare; other_rows: number }> => (USE_MOCK ? (await mock()).saveFare(body) : (await client.put(`${P}/fares/`, body)).data);

export const getZones = async (): Promise<{ results: Zone[] }> => (USE_MOCK ? (await mock()).zones() : (await client.get(`${P}/zones/`)).data);
export const createZone = async (body: Partial<Zone>): Promise<Zone> => (USE_MOCK ? (await mock()).createZone(body) : (await client.post(`${P}/zones/`, body)).data);
export const updateZone = async (id: string, body: Partial<Zone>): Promise<Zone> => (USE_MOCK ? (await mock()).updateZone(id, body) : (await client.patch(`${P}/zones/${id}/`, body)).data);

export const getReferralSettings = async (): Promise<ReferralState> => (USE_MOCK ? (await mock()).referrals() : (await client.get(`${P}/referrals/`)).data);
export const saveReferralSettings = async (body: Partial<ReferralSettings>): Promise<ReferralState> =>
  USE_MOCK ? (await mock()).saveReferrals(body) : (await client.put(`${P}/referrals/`, body)).data;
export const resolveReferralCopies = async (keep: string): Promise<ReferralState> =>
  USE_MOCK ? (await mock()).resolveReferrals(keep) : (await client.post(`${P}/referrals/resolve/`, { keep })).data;

export const SERVICE_TYPES: { key: ServiceType; label: string }[] = [
  { key: 'standard', label: 'Standard' },
  { key: 'shared', label: 'Shared' },
  { key: 'group', label: 'Group' },
  { key: 'dispatch', label: 'Dispatch (deliveries)' },
  { key: 'luxury', label: 'Luxury' },
];

export const ELIGIBILITY: Record<Eligibility, string> = {
  first_ride: 'First completed ride only',
  new_user: 'New users, within days of signing up',
  all_rides: 'Every qualifying ride',
};

export const REDEMPTION_STATUS: Record<RedemptionStatus, { label: string; tone: 'grey' | 'green' | 'red' | 'amber' }> = {
  applied: { label: 'Not paid to driver yet', tone: 'amber' },
  settled: { label: 'Paid to driver', tone: 'green' },
  reversed: { label: 'Trip cancelled', tone: 'grey' },
  failed: { label: 'Failed', tone: 'red' },
};

export const ZONE_TYPE: Record<ZoneType, string> = {
  airport: 'Airport',
  prime: 'Prime / busy area',
  corridor: 'Intercity or toll road',
  surge: 'Surge area',
  special: 'Event or special area',
};

export const ZONE_TRIGGER: Record<ZoneTrigger, string> = {
  pickup: 'Pickup is inside',
  dropoff: 'Drop-off is inside',
  either: 'Pickup or drop-off is inside',
  both: 'Pickup and drop-off are both inside',
};
