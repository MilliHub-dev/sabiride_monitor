import type { AxiosResponse } from 'axios';
import client from './client';
import type { Paginated } from './monitor';

/** AI agents on NVIDIA models. /api/v1/admin/agents/… */

export type Schedule = 'off' | 'hourly' | 'daily' | 'weekly';
export type RunStatus = 'queued' | 'running' | 'done' | 'failed';
export type Trigger = 'chat' | 'schedule' | 'manual';

export interface ToolInfo {
  key: string;
  label: string;
  kind: 'read' | 'write';
  help: string;
  /** Test-traffic tools: only people allowed to run test traffic can give them to an agent. */
  test_data?: boolean;
}

export interface AgentSettings {
  configured: boolean;
  model: string;
  daily_limit: number;
  used_today: number;
  tools: ToolInfo[];
}

export interface Agent {
  id: string;
  name: string;
  job: string;
  tools: string[];
  enabled: boolean;
  schedule: Schedule;
  hour: number;
  minute: number;
  weekday: number;
  schedule_label: string;
  next_run_at: string | null;
  last_run_at: string | null;
  starter: boolean;
  updated_by: string | null;
  updated_at: string | null;
  last_run: { id: string; status: RunStatus; trigger: Trigger; created_at: string; error: string | null } | null;
}

export type AgentInput = Partial<Pick<Agent, 'name' | 'job' | 'tools' | 'enabled' | 'schedule' | 'hour' | 'minute' | 'weekday'>>;

export interface RunAction {
  kind: 'message' | 'template' | 'team_email' | 'test_traffic';
  id: string | null;
  label: string;
  at: string;
}

export type Step =
  | { type: 'you' | 'schedule' | 'agent'; text: string; at: string | null }
  | { type: 'tool'; tool: string; label: string; args: Record<string, unknown>; result: unknown; failed: boolean };

export interface Run {
  id: string;
  agent: { id: string; name: string };
  trigger: Trigger;
  status: RunStatus;
  started_by: string | null;
  actions: RunAction[];
  turns: number;
  model: string;
  tokens: number;
  error: string | null;
  created_at: string;
  updated_at: string;
  summary: string;
  asked: string;
  steps?: Step[];
}

export const RUN_STATUS: Record<RunStatus, { label: string; tone: 'grey' | 'green' | 'red' | 'amber' | 'blue' }> = {
  queued: { label: 'Waiting to start', tone: 'amber' },
  running: { label: 'Working', tone: 'blue' },
  done: { label: 'Done', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
};
export const TRIGGER: Record<Trigger, string> = { chat: 'Chat', schedule: 'Scheduled', manual: 'Run now' };
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true';
const mock = async () => (await import('../mocks/agents')).agentsMock;
const G = '/api/v1/admin/agents';

export const getAgentSettings = async (): Promise<AgentSettings> => (USE_MOCK ? (await mock()).settings() : (await client.get(`${G}/settings/`)).data);
export const testConnection = async (): Promise<{ ok: boolean; model: string; message: string }> => (USE_MOCK ? (await mock()).test() : (await client.post(`${G}/test-connection/`)).data);
export const getAgents = async (): Promise<{ results: Agent[] }> => (USE_MOCK ? (await mock()).list() : (await client.get(`${G}/`)).data);
export const getAgent = async (id: string): Promise<Agent> => (USE_MOCK ? (await mock()).get(id) : (await client.get(`${G}/${id}/`)).data);
export const createAgent = async (body: AgentInput): Promise<Agent> => (USE_MOCK ? (await mock()).create(body) : (await client.post(`${G}/`, body)).data);
export const updateAgent = async (id: string, body: AgentInput): Promise<Agent> => (USE_MOCK ? (await mock()).update(id, body) : (await client.patch(`${G}/${id}/`, body)).data);
export const getRuns = (agentId: string) => async (params: Record<string, string | number>) =>
  (USE_MOCK
    ? { data: await (await mock()).runs(agentId, params) }
    : await client.get<Paginated<Run>>(`${G}/${agentId}/runs/`, { params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== 'all')) })) as AxiosResponse<Paginated<Run>>;
export const getRun = async (runId: string): Promise<Run> => (USE_MOCK ? (await mock()).run(runId) : (await client.get(`${G}/runs/${runId}/`)).data);
export const sendChat = async (agentId: string, message: string, runId?: string): Promise<Run> =>
  USE_MOCK ? (await mock()).chat(agentId, message, runId) : (await client.post(`${G}/${agentId}/chat/`, { message, ...(runId ? { run_id: runId } : {}) })).data;
export const runNow = async (agentId: string): Promise<Run> => (USE_MOCK ? (await mock()).runNow(agentId) : (await client.post(`${G}/${agentId}/run/`)).data);
