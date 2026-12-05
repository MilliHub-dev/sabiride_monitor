import type { AxiosResponse } from 'axios';
import client from './client';
import type { Paginated, Person } from './monitor';

/**
 * Rides, deliveries and ratings: details, cancelling, delivery status and
 * spreadsheet downloads. /api/v1/admin/rides/<id>/, /deliveries/, /ratings/
 */

export interface Payment {
  status: 'pending' | 'confirmed' | 'cancelled' | string;
  /** Present only for roles that may see money. */
  charged?: number | null;
  fare?: number | null;
  discount?: number | null;
}

export interface RatingItem {
  stars: number;
  tags: string[];
  comment: string;
  by: string | null;
  created_at: string | null;
}

export interface DriverInfo extends Person {
  driver_id: string;
  car?: string;
  plate?: string | null;
}

export interface PassengerInfo extends Person {
  passenger_id: string;
}

export interface RideDetail {
  id: string;
  status: string;
  service_type: string;
  option: string;
  schedule_on: string | null;
  created_at: string | null;
  updated_at: string | null;
  invite_code: string | null;
  driver: DriverInfo | null;
  host: PassengerInfo | null;
  participants: {
    id: string;
    passenger: PassengerInfo | null;
    is_host: boolean;
    progress: string;
    pickup: string;
    destination: string;
    start_on: string | null;
    end_on: string | null;
    minutes: number | null;
    payment: Payment | null;
  }[];
  ratings: RatingItem[];
  money_hidden: boolean;
  can_cancel: boolean;
}

export interface CancelResult {
  cancelled: number;
  skipped: number;
  failed: { id: string; error: string }[];
  not_found: number;
}

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';

export interface DeliveryRow {
  id: string;
  status: DeliveryStatus;
  sender: Person | null;
  recipient_name: string;
  recipient_phone: string;
  driver: Person | null;
  pickup: string;
  destination: string;
  created_at: string | null;
  ended_at: string | null;
}

export interface DeliveryDetail {
  id: string;
  status: DeliveryStatus;
  sender: PassengerInfo | null;
  recipient: { name: string; phone: string; email: string | null };
  confirmation_code: string | null;
  driver: DriverInfo | null;
  pickup: string;
  destination: string;
  packages: { type: string; status: string; weight: number | null; dimensions: string; description: string; cancel_reason: string }[];
  notes: string;
  proof_url: string | null;
  minutes: number | null;
  estimated_arrival: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  payment: Payment | null;
  ratings: RatingItem[];
  money_hidden: boolean;
  can_change: boolean;
}

export type DeliveryPage = Paginated<DeliveryRow> & {
  facets: { states?: string[]; counts?: Record<DeliveryStatus, number> };
};

export interface RatingRow {
  id: string;
  kind: 'ride' | 'delivery';
  object_id: string;
  stars: number;
  tags: string[];
  comment: string;
  passenger: Person | null;
  driver: Person | null;
  created_at: string | null;
}

export type RatingPage = Paginated<RatingRow> & {
  summary: {
    average: number | null;
    total: number;
    by_stars: Record<string, number>;
    tags: { tag: string; label: string; count: number }[];
  };
};

export const DELIVERY_STATUS: Record<DeliveryStatus, { label: string; tone: 'grey' | 'green' | 'dark' | 'red' | 'amber' | 'blue' }> = {
  PENDING: { label: 'Waiting for driver', tone: 'amber' },
  ASSIGNED: { label: 'Driver assigned', tone: 'blue' },
  PICKED_UP: { label: 'Picked up', tone: 'blue' },
  IN_TRANSIT: { label: 'On the way', tone: 'blue' },
  DELIVERED: { label: 'Delivered', tone: 'green' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};

export const RIDE_STATUS: Record<string, { label: string; tone: 'grey' | 'green' | 'dark' | 'red' | 'amber' | 'blue' }> = {
  active: { label: 'Looking for driver', tone: 'amber' },
  matched: { label: 'Driver matched', tone: 'blue' },
  complete: { label: 'Completed', tone: 'green' },
  cancel: { label: 'Cancelled', tone: 'red' },
};

export const PROGRESS: Record<string, string> = {
  created: 'Waiting',
  en_route: 'Driver on the way',
  ongoing: 'On the ride',
  completed: 'Dropped off',
  cancelled: 'Cancelled',
};

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/records')).recordsMock;
const A = '/api/v1/admin';

const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'));

export const getRide = async (id: string): Promise<RideDetail> => (USE_MOCK ? (await mock()).ride(id) : (await client.get(`${A}/rides/${id}/`)).data);

export const cancelRides = async (ids: string[], reason: string): Promise<CancelResult> =>
  USE_MOCK ? (await mock()).cancel(ids, reason) : (await client.post(`${A}/rides/cancel/`, { ids, reason })).data;

export const getDeliveries = async (params: Record<string, string | number>) =>
  (USE_MOCK
    ? { data: await (await mock()).deliveries(clean(params)) }
    : await client.get<DeliveryPage>(`${A}/deliveries/`, { params: clean(params) })) as AxiosResponse<DeliveryPage>;

export const getDelivery = async (id: string): Promise<DeliveryDetail> =>
  USE_MOCK ? (await mock()).delivery(id) : (await client.get(`${A}/deliveries/${id}/`)).data;

export const setDeliveryStatus = async (id: string, status: 'DELIVERED' | 'CANCELLED', reason: string): Promise<DeliveryDetail> =>
  USE_MOCK ? (await mock()).setStatus(id, status, reason) : (await client.post(`${A}/deliveries/${id}/status/`, { status, reason })).data;

export const getRatings = async (params: Record<string, string | number>) =>
  (USE_MOCK
    ? { data: await (await mock()).ratings(clean(params)) }
    : await client.get<RatingPage>(`${A}/ratings/`, { params: clean(params) })) as AxiosResponse<RatingPage>;

/** Download the list (with the same filters) as a CSV spreadsheet. */
export async function downloadSpreadsheet(what: 'rides' | 'deliveries', params: Record<string, string | number>) {
  const p = clean(params);
  delete p.page;
  let blob: Blob;
  if (USE_MOCK) {
    blob = new Blob(['﻿' + (await (await mock()).csv(what, p))], { type: 'text/csv' });
  } else {
    const res = await client.get(`${A}/${what}/export/`, { params: p, responseType: 'blob' });
    blob = res.data as Blob;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sabi-${what}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The list's filters as query parameters, the way useFilteredList sends them. */
export function listParams(filters: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (k === 'dateFrom') out.date_from = v;
    else if (k === 'dateTo') out.date_to = v;
    else out[k] = v;
  }
  return out;
}
