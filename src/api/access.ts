import client from './client';
import type { Admin } from '../types';

/** Roles, team members and the activity log: /api/v1/admin/... */

export interface CatalogGroup {
  group: string;
  permissions: { key: string; label: string; description: string; available: boolean }[];
}

export interface Role {
  id: string;
  name: string;
  description: string;
  is_owner: boolean;
  permissions: string[];
  member_count: number;
  /** False when the role holds permissions above yours. */
  can_manage: boolean;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  is_superuser: boolean;
  active: boolean;
  role: { id: string; name: string; is_owner: boolean } | null;
  added_at: string | null;
  added_by: string | null;
  last_login: string | null;
  is_you: boolean;
  can_manage: boolean;
  new_account?: boolean;
  temporary_password?: string | null;
}

export interface AccessLogEntry {
  id: number;
  action: string;
  summary: string;
  actor: string;
  created_at: string;
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';

/** Pull the server's plain-language refusal out of an error. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Try again.'): string {
  const e = err as { response?: { data?: { message?: string; detail?: string } }; message?: string };
  return e?.response?.data?.message || e?.response?.data?.detail || (e?.message && !e.response ? e.message : '') || fallback;
}

interface MeResponse {
  id: string;
  name: string;
  email: string;
  is_superuser: boolean;
  role: Admin['role'];
  permissions: string[];
}

export async function getMe(): Promise<Admin> {
  if (USE_MOCK) return (await import('../mocks/access')).mockApi.me();
  const { data } = await client.get<MeResponse>('/api/v1/admin/me/');
  return { id: data.id, name: data.name, email: data.email, isSuperuser: data.is_superuser, role: data.role, permissions: data.permissions };
}

async function api() {
  return USE_MOCK ? (await import('../mocks/access')).mockApi : null;
}

export async function getCatalog(): Promise<CatalogGroup[]> {
  const m = await api();
  if (m) return m.catalog();
  return (await client.get<CatalogGroup[]>('/api/v1/admin/permissions/')).data;
}

export async function getRoles(): Promise<Role[]> {
  const m = await api();
  if (m) return m.roles();
  return (await client.get<Role[]>('/api/v1/admin/roles/')).data;
}

export async function saveRole(role: { id?: string; name: string; description: string; permissions: string[] }): Promise<Role> {
  const m = await api();
  if (m) return m.saveRole(role);
  const body = { name: role.name, description: role.description, permissions: role.permissions };
  return role.id
    ? (await client.patch<Role>(`/api/v1/admin/roles/${role.id}/`, body)).data
    : (await client.post<Role>('/api/v1/admin/roles/', body)).data;
}

export async function deleteRole(id: string): Promise<void> {
  const m = await api();
  if (m) return m.deleteRole(id);
  await client.delete(`/api/v1/admin/roles/${id}/`);
}

export async function getTeam(): Promise<Member[]> {
  const m = await api();
  if (m) return m.team();
  return (await client.get<Member[]>('/api/v1/admin/team/')).data;
}

export async function addMember(body: { email: string; first_name: string; last_name: string; role_id: string }): Promise<Member> {
  const m = await api();
  if (m) return m.addMember(body);
  return (await client.post<Member>('/api/v1/admin/team/', body)).data;
}

export async function updateMember(id: string, body: { role_id?: string; active?: boolean }): Promise<Member> {
  const m = await api();
  if (m) return m.updateMember(id, body);
  return (await client.patch<Member>(`/api/v1/admin/team/${id}/`, body)).data;
}

export async function getAccessLog(): Promise<AccessLogEntry[]> {
  const m = await api();
  if (m) return m.log();
  return (await client.get<AccessLogEntry[]>('/api/v1/admin/access-log/')).data;
}
