import client from './client';

/**
 * Overview analytics: GET /api/v1/admin/overview/?period=…
 *
 * One call returns every section of the Overview page. Each section is
 * computed independently on the server and comes back `null` if it failed,
 * so every card must cope with a missing section.
 */

export type Period = 'today' | 'this_week' | 'this_month' | 'this_year' | 'all_time';

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This week' },
  { value: 'this_month', label: 'This month' },
  { value: 'this_year', label: 'This year' },
  { value: 'all_time', label: 'All time' },
];

/** Money arrives as a number (DRF serialises Decimal as float). */
type Money = number;

export interface Overview {
  period: Period;
  period_label: string;
  /** True when the signed-in role may not see money figures. */
  money_hidden?: boolean;
  people: {
    total_users: number;
    new_users: number;
    total_passengers: number;
    total_drivers: number;
    new_drivers: number;
    drivers_online: number;
    dispatch_drivers: number;
  } | null;
  journeys: {
    rides: { total: number; completed: number; cancelled: number; active: number; matched: number };
    deliveries: { total: number; delivered: number; cancelled: number };
    completion_rate: number | null;
  } | null;
  ride_mix: { label: string; count: number; percent: number }[] | null;
  growth: { labels: string[]; series: { name: string; points: number[] }[] } | null;
  cashflow: { label: string; money_in: Money; money_out: Money }[] | null;
  revenue: {
    wallets: {
      total: Money;
      passenger_total: Money;
      driver_total: Money;
      passenger_count: number;
      driver_count: number;
      funded_count: number;
    };
    rides: {
      total_rides: number;
      gross_volume: Money;
      net_payments: Money;
      subsidies: Money;
      average_fare: Money;
      confirmed_payments: Money;
      unconfirmed_payments: Money;
    };
    subscriptions: {
      total_revenue: Money;
      total_drivers: number;
      active_drivers: number;
      breakdown: Record<string, { plan_name: string; subscription_count: number; active_count: number; revenue: Money }>;
    };
    service_charges: {
      total_fees: Money;
      service_fee_per_ride: Money;
      wallet_transaction_fees: Money;
      combined_total: Money;
    };
    deposits: {
      total_deposited: Money;
      deposit_count: number;
      depositor_count: number;
      pending_total: Money;
      pending_count: number;
    };
  } | null;
  promotions: { active_campaigns: number; redemptions: number; discount_given: Money | null } | null;
  referrals: { total: number; signups: number; first_rides: number } | null;
  notifications: { sent: number } | null;
  most_active_driver: {
    name: string;
    phone: string | null;
    state: string | null;
    completed_rides: number;
    /** null when the role may not see money. */
    gross_earned: Money | null;
    rating: number | null;
    is_online: boolean;
  } | null;
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

export const getOverview = async (period: Period): Promise<Overview> => {
  if (USE_MOCK) {
    const { MOCK_OVERVIEW } = await import('../mocks/overview');
    // Mirror the server: money sections are withheld from roles without finance.view.
    const me = await (await import('../mocks/access')).mockApi.me();
    if (!me.isSuperuser && !me.permissions?.includes('finance.view')) {
      return {
        ...MOCK_OVERVIEW,
        period,
        money_hidden: true,
        revenue: null,
        cashflow: null,
        promotions: MOCK_OVERVIEW.promotions && { ...MOCK_OVERVIEW.promotions, discount_given: null },
        most_active_driver: MOCK_OVERVIEW.most_active_driver && { ...MOCK_OVERVIEW.most_active_driver, gross_earned: null },
      };
    }
    return { ...MOCK_OVERVIEW, period };
  }
  const res = await client.get<Overview>('/api/v1/admin/overview/', { params: { period } });
  return res.data;
};
