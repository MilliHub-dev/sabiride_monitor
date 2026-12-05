import axios from 'axios';
import client from './client';
import type { Admin } from '../types';

interface StaffLoginResponse {
  access_token: string;
  refresh_token: string;
  staff_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
  new_staff: boolean;
  admin_role?: { id: string; name: string; is_owner: boolean } | null;
  permissions?: string[];
  is_superuser?: boolean;
}

export interface LoginResponse {
  token: string;
  refreshToken: string;
  admin: Admin;
}

export const login = async (
  email: string,
  password: string,
): Promise<{ data: LoginResponse }> => {
  let res;
  try {
    res = await client.post<StaffLoginResponse>(
      '/api/v1/users/login/staff',
      { email, password },
    );
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.data?.message) {
      throw new Error(err.response.data.message);
    }
    throw new Error('Could not reach the server. Check your connection.');
  }

  const { access_token, refresh_token, staff_id, first_name, last_name, email: userEmail, admin_role, permissions, is_superuser } = res.data;

  return {
    data: {
      token: access_token,
      refreshToken: refresh_token,
      admin: {
        id: staff_id,
        email: userEmail,
        name: `${first_name} ${last_name}`.trim(),
        role: admin_role ?? null,
        permissions: permissions ?? [],
        isSuperuser: !!is_superuser,
      },
    },
  };
};

export const logout = () => Promise.resolve();

// There is deliberately no getMe here.
//
// It used to call /api/v1/users/me/sabi-rider - the *driver* profile endpoint,
// which a staff account cannot use. The backend exposes me/sabi-rider and
// me/sabi-passenger but no staff equivalent, so there is nothing correct to
// point it at. The admin's identity comes from the staff login response and is
// held in useAuthStore; add a real endpoint before reintroducing this.
