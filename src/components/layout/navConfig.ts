import type { IconName } from '../ui/Icon';
import { PERM } from '../../hooks/useCan';

/** The sidebar menu, and each page's header title and subtitle. */
export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  /** Page subtitle shown in the shell header. */
  description: string;
  /** Planned for a later step; the page explains what is coming. */
  soon?: string;
  /** Shown to anyone holding ANY of these permissions. */
  perms: string[];
}

export const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Main Menu',
    items: [
      { to: '/', label: 'Overview', icon: 'overview', description: 'Everything happening on Sabi Ride, in one place.', perms: [PERM.overview] },
      { to: '/live-map', label: 'Live Map', icon: 'map', description: 'Online drivers and incoming ride requests, live.', perms: [PERM.liveMap, PERM.assign] },
      { to: '/rides', label: 'Dispatch', icon: 'dispatch', description: 'Ride requests as they arrive. Assign a driver by hand.', perms: [PERM.liveMap, PERM.assign] },
      { to: '/streams', label: 'Streams', icon: 'streams', description: 'Live video from rides in progress.', perms: [PERM.streams] },
    ],
  },
  {
    title: 'Records',
    items: [
      { to: '/all-rides', label: 'All Rides', icon: 'rides', description: 'Every ride on record, searchable and filterable.', perms: [PERM.rides] },
      { to: '/deliveries', label: 'Deliveries', icon: 'box', description: 'Every package sent with Sabi Ride.', perms: [PERM.rides] },
      { to: '/ratings', label: 'Ratings', icon: 'star', description: 'What passengers and senders say about their trips.', perms: [PERM.rides] },
      { to: '/drivers', label: 'Drivers', icon: 'drivers', description: 'Every Sabi driver and dispatch rider.', perms: [PERM.drivers] },
      { to: '/passengers', label: 'Passengers', icon: 'passengers', description: 'Every Sabi passenger.', perms: [PERM.passengers] },
      { to: '/identity-checks', label: 'Identity checks', icon: 'shield', description: 'Selfie identity checks from Dojah, and changing a result by hand.', perms: [PERM.driversVerify] },
      { to: '/referrals', label: 'Referrals', icon: 'referrals', description: 'Who is bringing new people to Sabi Ride.', perms: [PERM.referrals] },
    ],
  },
  {
    title: 'Money',
    items: [
      { to: '/wallets', label: 'Wallets', icon: 'wallet', description: 'Every wallet, the company wallet, and balance changes.', perms: [PERM.finance] },
      { to: '/transactions', label: 'Transactions', icon: 'card', description: 'Wallet transactions, bank withdrawals and ride payments.', perms: [PERM.finance] },
      { to: '/subscriptions', label: 'Subscriptions', icon: 'tag', description: 'Driver plans: who is subscribed, and the plans on sale.', perms: [PERM.finance] },
      { to: '/revenue', label: 'Revenue', icon: 'trend', description: 'Money in and out over any period.', perms: [PERM.finance] },
    ],
  },
  {
    title: 'Pricing & promotions',
    items: [
      { to: '/discounts', label: 'Discounts', icon: 'percent', description: 'Discount campaigns and promo codes, and paying drivers for discounted trips.', perms: [PERM.pricing] },
      { to: '/fares', label: 'Fare prices', icon: 'coins', description: 'What trips cost: base charge, distance, time, ride types and limits.', perms: [PERM.pricing] },
      { to: '/zones', label: 'Pricing zones', icon: 'pin', description: 'Areas where trips cost more, like airports and busy districts.', perms: [PERM.pricing] },
      { to: '/online-bonus', label: 'Online-time bonus', icon: 'clock', description: 'Pay drivers for the hours they stay online.', perms: [PERM.pricing] },
      { to: '/referral-points', label: 'Referral points', icon: 'referrals', description: 'Points for inviting people to Sabi Ride.', perms: [PERM.pricing] },
    ],
  },
  {
    title: 'Automation',
    items: [
      { to: '/agents', label: 'AI Agents', icon: 'agents', description: 'Assistants that read the figures, report to the team and draft messages for approval.', perms: [PERM.agents] },
      { to: '/messages', label: 'Messages', icon: 'messages', description: 'Emails, SMS, push notifications and automatic alerts.', perms: [PERM.messagesSend, PERM.messagesApprove] },
      { to: '/test-traffic', label: 'Test traffic', icon: 'flask', description: 'Test drivers and passengers riding in Abuja and Uyo, with the speed of every step.', perms: [PERM.testTraffic] },
      { to: '/notifications', label: 'Notification history', icon: 'bell', description: "Everything shown in people's app notification list, and who got it.", perms: [PERM.messagesSend, PERM.messagesApprove] },
    ],
  },
  {
    title: 'General',
    items: [
      { to: '/roles', label: 'Roles & Access', icon: 'roles', description: 'Who on the team can see and do what.', perms: [PERM.team] },
      { to: '/scheduled-tasks', label: 'Scheduled tasks', icon: 'calendar', description: 'The automatic background jobs, and switching them on or off.', perms: [PERM.tasks] },
    ],
  },
];

export const allNavItems = navGroups.flatMap((g) => g.items);
