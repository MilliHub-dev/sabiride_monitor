import type { Overview } from '../api/overview';

/** Example figures for VITE_USE_MOCK_DATA=true. Not real platform data. */
export const MOCK_OVERVIEW: Overview = {
  period: 'this_month',
  period_label: 'This Month',
  people: {
    total_users: 4820,
    new_users: 312,
    total_passengers: 4105,
    total_drivers: 715,
    new_drivers: 41,
    drivers_online: 86,
    dispatch_drivers: 120,
  },
  journeys: {
    rides: { total: 1873, completed: 1402, cancelled: 288, active: 121, matched: 62 },
    deliveries: { total: 264, delivered: 231, cancelled: 18 },
    completion_rate: 74.9,
  },
  ride_mix: [
    { label: 'standard', count: 1120, percent: 59.8 },
    { label: 'shared', count: 380, percent: 20.3 },
    { label: 'dispatch', count: 214, percent: 11.4 },
    { label: 'group', count: 101, percent: 5.4 },
    { label: 'luxury', count: 58, percent: 3.1 },
  ],
  growth: {
    labels: ['Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'May 26', 'Jun 26', 'Jul 26', 'Aug 26', 'Sep 26', 'Oct 26', 'Nov 26', 'Dec 26'],
    series: [
      { name: 'New users', points: [120, 180, 160, 240, 310, 290, 340, 420, 380, 460, 510, 312] },
      { name: 'Rides', points: [300, 420, 510, 640, 700, 820, 910, 1100, 1240, 1500, 1720, 1873] },
      { name: 'Deliveries', points: [40, 55, 70, 92, 110, 130, 150, 170, 190, 220, 250, 264] },
    ],
  },
  cashflow: [
    { label: 'Jul', money_in: 2150000, money_out: 1320000 },
    { label: 'Aug', money_in: 2840000, money_out: 1610000 },
    { label: 'Sep', money_in: 2410000, money_out: 1980000 },
    { label: 'Oct', money_in: 3320000, money_out: 2150000 },
    { label: 'Nov', money_in: 4100000, money_out: 2620000 },
    { label: 'Dec', money_in: 1890000, money_out: 980000 },
  ],
  revenue: {
    wallets: { total: 6482300, passenger_total: 3921000, driver_total: 2561300, passenger_count: 3980, driver_count: 702, funded_count: 1844 },
    rides: {
      total_rides: 1402,
      gross_volume: 5820400,
      net_payments: 5512900,
      subsidies: 307500,
      average_fare: 4151,
      confirmed_payments: 4210000,
      unconfirmed_payments: 1302900,
    },
    subscriptions: {
      total_revenue: 1240000,
      total_drivers: 214,
      active_drivers: 188,
      breakdown: {
        weekly: { plan_name: 'Weekly', subscription_count: 140, active_count: 122, revenue: 560000 },
        monthly: { plan_name: 'Monthly', subscription_count: 74, active_count: 66, revenue: 680000 },
      },
    },
    service_charges: { total_fees: 280400, service_fee_per_ride: 200, wallet_transaction_fees: 41200, combined_total: 321600 },
    deposits: { total_deposited: 7350000, deposit_count: 2210, depositor_count: 1350, pending_total: 182000, pending_count: 37 },
  },
  promotions: { active_campaigns: 4, redemptions: 512, discount_given: 307500 },
  referrals: { total: 233, signups: 198, first_rides: 121 },
  notifications: { sent: 46 },
  most_active_driver: {
    name: 'Example Driver',
    phone: '08000000000',
    state: 'FCT',
    completed_rides: 168,
    gross_earned: 702400,
    rating: 4.8,
    is_online: true,
  },
};
