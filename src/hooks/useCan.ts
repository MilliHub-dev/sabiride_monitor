import { useCallback } from 'react';
import { useAuthStore } from '../store/useAuthStore';

/** Permission keys, matching the server's access/catalog.py. */
export const PERM = {
  overview: 'overview.view',
  finance: 'finance.view',
  export: 'data.export',
  liveMap: 'live_map.view',
  assign: 'dispatch.assign',
  streams: 'streams.view',
  rides: 'rides.view',
  drivers: 'drivers.view',
  passengers: 'passengers.view',
  referrals: 'referrals.view',
  ridesManage: 'rides.manage',
  financeManage: 'finance.manage',
  pricing: 'pricing.view',
  pricingManage: 'pricing.manage',
  accountsEdit: 'accounts.edit',
  driversVerify: 'drivers.verify',
  team: 'team.manage',
  tasks: 'tasks.manage',
  messagesSend: 'messages.send',
  messagesApprove: 'messages.approve',
  agents: 'agents.manage',
  testTraffic: 'test_traffic.manage',
} as const;

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

/**
 * `can(...keys)` - true if the signed-in admin holds ANY of the keys.
 *
 * This only decides what the panel shows. The server checks every request
 * itself, so a hidden button is a convenience, not the protection.
 */
export function useCan() {
  const admin = useAuthStore((s) => s.admin);
  return useCallback(
    (...keys: string[]) => {
      if (USE_MOCK && !admin?.permissions) return true;
      if (admin?.isSuperuser) return true;
      const held = admin?.permissions ?? [];
      return keys.some((k) => held.includes(k));
    },
    [admin],
  );
}
