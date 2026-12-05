import type { AxiosResponse } from 'axios';
import client from './client';
import type { Paginated, Person } from './monitor';
import type { Overview } from './overview';

/**
 * Money: wallets, balance changes, transactions, withdrawals, payments,
 * subscriptions, revenue and the company wallet. /api/v1/admin/money/…
 */

export type Holder = 'driver' | 'passenger' | 'staff';

export interface MoneySummary {
  wallets: { count: number; funded: number; total: number; drivers: number; passengers: number; owing_count: number; owing_total: number };
  company: { email: string; name: string | null; balance: number | null; wallet_id: number | null } | null;
  withdrawals: { pending: number; pending_amount: number; stuck: number };
  adjustments_pending: number;
  approval_threshold: number;
  can_manage: boolean;
  is_owner: boolean;
}

export interface WalletRow {
  id: number;
  user: Person;
  balance: number;
  holder: Holder[];
  is_active: boolean;
}

export interface TransactionRow {
  id: number;
  type: string;
  recipient: string | null;
  amount: number;
  fee: number;
  status: string;
  reference: string | null;
  timestamp: string | null;
  wallet_id?: number;
  user?: Person;
}

export interface WithdrawalRow {
  id: number;
  reference: string;
  recipient_code: string;
  amount: number;
  reason: string | null;
  status: 'pending' | 'success' | 'failed' | string;
  stuck: boolean;
  created_at: string | null;
  updated_at: string | null;
  user?: Person;
  wallet_id?: number | null;
}

export type AdjustmentStatus = 'pending' | 'applied' | 'rejected' | 'cancelled' | 'failed';

export interface Adjustment {
  id: string;
  wallet_id: number;
  user: Person;
  direction: 'credit' | 'debit';
  amount: number;
  reason: string;
  status: AdjustmentStatus;
  requested_by: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string;
  balance_before: number | null;
  balance_after: number | null;
  created_at: string | null;
  mine: boolean;
  can_decide: boolean;
}

export interface WalletDetail extends WalletRow {
  is_company: boolean;
  virtual_account: { account_name: string; account_number: string; bank_name: string; is_active: boolean } | null;
  transactions: TransactionRow[];
  withdrawals: WithdrawalRow[];
  adjustments: Adjustment[];
  can_adjust: boolean;
  approval_threshold: number;
}

export interface PaymentRow {
  id: string;
  kind: 'ride' | 'delivery';
  object_id: string;
  payer: Person | null;
  charged: number | null;
  fare: number | null;
  discount: number | null;
  status: string;
  created_at: string | null;
}

export interface Plan {
  id: number;
  plan_name: string;
  plan_type: 'daily' | 'weekly' | 'monthly' | 'custom';
  duration: number;
  days: number;
  description: string;
  price: number;
  active: boolean;
  constraint_type: 'any' | 'new_users_only' | 'once_per_user';
  grace_enabled: boolean;
  grace_min_rides: number;
  grace_min_earnings: number;
  grace_high_value_earnings: number | null;
  grace_max_days: number | null;
  subscribers: number;
  active_now: number;
}

export interface SubscriptionRow {
  id: number;
  driver: Person & { driver_id: string };
  plan: { id: number; name: string; price: number };
  start_date: string | null;
  end_date: string | null;
  expired: boolean;
  grace: { in_grace: boolean; reason: string; rides: number; earnings: number; ends_at: string | null } | null;
}

export type RevenuePeriod = 'today' | 'this_week' | 'this_month' | 'this_year' | 'all_time' | 'custom';
export interface Revenue {
  period: RevenuePeriod;
  period_label: string;
  metrics: NonNullable<Overview['revenue']>;
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/money')).moneyMock;
const M = '/api/v1/admin/money';

const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'));

/** List endpoints, shaped for useFilteredList. */
const list = <T, X = object>(path: string, mockName: keyof Awaited<ReturnType<typeof mock>>) =>
  async (params: Record<string, string | number>) =>
    (USE_MOCK
      ? { data: await ((await mock())[mockName] as (p: Record<string, unknown>) => Promise<Paginated<T> & X>)(clean(params)) }
      : await client.get<Paginated<T> & X>(`${M}/${path}/`, { params: clean(params) })) as AxiosResponse<Paginated<T> & X>;

export const getMoneySummary = async (): Promise<MoneySummary> => (USE_MOCK ? (await mock()).summary() : (await client.get(`${M}/summary/`)).data);
export const getWallets = list<WalletRow>('wallets', 'wallets');
export const getWallet = async (id: number): Promise<WalletDetail> => (USE_MOCK ? (await mock()).wallet(id) : (await client.get(`${M}/wallets/${id}/`)).data);
export const adjustWallet = async (id: number, body: { direction: 'credit' | 'debit'; amount: string; reason: string }): Promise<{ adjustment: Adjustment; wallet: WalletDetail }> =>
  USE_MOCK ? (await mock()).adjust(id, body) : (await client.post(`${M}/wallets/${id}/adjust/`, body)).data;
export const getAdjustments = list<Adjustment, { counts: Record<AdjustmentStatus, number> }>('adjustments', 'adjustments');
export const decideAdjustment = async (id: string, action: 'approve' | 'reject', note = ''): Promise<Adjustment> =>
  USE_MOCK ? (await mock()).decide(id, action, note) : (await client.post(`${M}/adjustments/${id}/`, { action, note })).data;
export const getTransactions = list<TransactionRow, { facets: { types?: string[]; statuses?: string[] } }>('transactions', 'transactions');
export const getWithdrawals = list<WithdrawalRow, { counts: Record<string, number> }>('withdrawals', 'withdrawals');
export const getPayments = list<PaymentRow, { totals: { charged: number; fare: number; discount: number } }>('payments', 'payments');
export const getPlans = async (): Promise<{ results: Plan[]; can_manage: boolean }> => (USE_MOCK ? (await mock()).plans() : (await client.get(`${M}/plans/`)).data);
export const createPlan = async (body: Partial<Plan>): Promise<Plan> => (USE_MOCK ? (await mock()).createPlan(body) : (await client.post(`${M}/plans/`, body)).data);
export const updatePlan = async (id: number, body: Partial<Plan>): Promise<Plan> => (USE_MOCK ? (await mock()).updatePlan(id, body) : (await client.patch(`${M}/plans/${id}/`, body)).data);
export const getSubscriptions = list<SubscriptionRow, { can_manage: boolean }>('subscriptions', 'subscriptions');
export const extendSubscription = async (id: number, days: number, reason: string): Promise<SubscriptionRow> =>
  USE_MOCK ? (await mock()).extend(id, days, reason) : (await client.post(`${M}/subscriptions/${id}/extend/`, { days, reason })).data;
export const givePlan = async (driverId: string, planId: number, reason: string): Promise<SubscriptionRow> =>
  USE_MOCK ? (await mock()).give(driverId, planId, reason) : (await client.post(`${M}/drivers/${driverId}/give-plan/`, { plan_id: planId, reason })).data;
export const getRevenue = async (params: { period: RevenuePeriod; date_from?: string; date_to?: string }): Promise<Revenue> =>
  USE_MOCK ? (await mock()).revenue(params) : (await client.get(`${M}/revenue/`, { params: clean(params) })).data;
export const setCompanyWallet = async (email: string): Promise<{ email: string }> =>
  USE_MOCK ? (await mock()).setCompany(email) : (await client.put(`${M}/company-wallet/`, { email })).data;

/** Download transactions or payments (same filters) as a CSV spreadsheet. */
export async function downloadMoneySheet(what: 'transactions' | 'payments', params: Record<string, string | number>) {
  const p = clean(params);
  delete p.page;
  let blob: Blob;
  if (USE_MOCK) {
    blob = new Blob(['﻿' + (await (await mock()).csv(what, p))], { type: 'text/csv' });
  } else {
    blob = (await client.get(`${M}/${what}/export/`, { params: p, responseType: 'blob' })).data as Blob;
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

export const naira = (n: number | null | undefined) =>
  n === null || n === undefined ? '-' : `${n < 0 ? '-' : ''}₦${Math.abs(n).toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const ADJ_STATUS: Record<AdjustmentStatus, { label: string; tone: 'grey' | 'green' | 'red' | 'amber' | 'blue' }> = {
  pending: { label: 'Waiting for approval', tone: 'amber' },
  applied: { label: 'Applied', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
  failed: { label: 'Could not apply', tone: 'red' },
};

export const PLAN_TYPE: Record<Plan['plan_type'], string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', custom: 'Custom' };
export const CONSTRAINT: Record<Plan['constraint_type'], string> = { any: 'Anyone', new_users_only: 'New drivers only (first 7 days)', once_per_user: 'Once per driver' };
