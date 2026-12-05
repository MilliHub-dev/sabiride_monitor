import { create } from 'zustand';
import type { Admin } from '../types';

interface AuthState {
  admin: Admin | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  /** True once this visit's role has been confirmed by the server. */
  accessChecked: boolean;
  markAccessChecked: () => void;
  setAuth: (admin: Admin, token: string, refreshToken?: string) => void;
  /** Refresh role and permissions, e.g. from /admin/me on page load. */
  setAdmin: (admin: Admin) => void;
  clearAuth: () => void;
  updateToken: (token: string) => void;
}

const PROFILE_KEY = 'sabi_admin_profile';

/** The signed-in admin, kept across reloads so menus don't flicker empty. */
function loadProfile(): Admin | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as Admin) : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  admin: loadProfile(),
  token: localStorage.getItem('sabi_admin_token'),
  refreshToken: localStorage.getItem('sabi_admin_refresh_token'),
  isAuthenticated: !!localStorage.getItem('sabi_admin_token'),
  accessChecked: false,
  markAccessChecked: () => set({ accessChecked: true }),
  setAuth: (admin, token, refreshToken) => {
    localStorage.setItem('sabi_admin_token', token);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(admin));
    if (refreshToken) {
      localStorage.setItem('sabi_admin_refresh_token', refreshToken);
    }
    set({ admin, token, refreshToken: refreshToken || null, isAuthenticated: true, accessChecked: true });
  },
  setAdmin: (admin) => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(admin));
    set({ admin, accessChecked: true });
  },
  clearAuth: () => {
    localStorage.removeItem('sabi_admin_token');
    localStorage.removeItem('sabi_admin_refresh_token');
    localStorage.removeItem(PROFILE_KEY);
    set({ admin: null, token: null, refreshToken: null, isAuthenticated: false });
  },
  updateToken: (token) => {
    localStorage.setItem('sabi_admin_token', token);
    set({ token });
  },
}));
