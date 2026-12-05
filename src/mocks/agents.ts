import type { Paginated } from '../api/monitor';
import type { Agent, AgentInput, AgentSettings, Run, Step, ToolInfo } from '../api/agents';
import { WEEKDAYS } from '../api/agents';
import { mockApi } from './access';

/** In-memory AI agents for VITE_USE_MOCK_DATA=true. Example figures only; no model is called. */

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600_000).toISOString();
const wait = <T>(v: T, ms = 150) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), ms));
const fail = (message: string, status = 400) => Promise.reject({ response: { status, data: { message } } });
const guard = async () => {
  const m = await mockApi.me();
  if (!m.isSuperuser && !m.permissions?.includes('agents.manage')) throw { response: { status: 403, data: { message: "You don't have permission to do that." } } };
  return m;
};

const TOOLS: ToolInfo[] = [
  { key: 'platform_figures', label: 'Headline figures', kind: 'read', help: 'Rides, deliveries, sign-ups, drivers online and requests with no driver, compared with the period before.' },
  { key: 'rides_by_state', label: 'Rides by state', kind: 'read', help: 'Rides, completions, cancellations and requests with no driver, per state.' },
  { key: 'drivers_by_state', label: 'Drivers by state', kind: 'read', help: 'How many drivers each state has, and how many are online right now.' },
  { key: 'unanswered_requests', label: 'Requests with no driver', kind: 'read', help: 'Ride requests that found no driver, by state, hour and ride type.' },
  { key: 'count_audience', label: 'Count a group', kind: 'read', help: 'How many people are in a group (e.g. offline drivers in Kano) and how many can be reached.' },
  { key: 'recent_messages', label: 'Recent messages', kind: 'read', help: "Messages sent or waiting recently, with results, so it doesn't repeat itself." },
  { key: 'list_templates', label: 'Message templates', kind: 'read', help: 'The saved message templates.' },
  { key: 'live_discounts', label: 'Live discounts', kind: 'read', help: 'Discount codes running now (no budget figures).' },
  { key: 'draft_message', label: 'Draft messages', kind: 'write', help: 'Draft an email, SMS or push to a group. It always waits for a person to approve it.' },
  { key: 'save_template', label: 'Save templates', kind: 'write', help: 'Save new message wording as a template for the team.' },
  { key: 'email_team_report', label: 'Email the team a report', kind: 'write', help: 'Email an internal report to the team list set in Messages (daily summary recipients). Goes only to staff.' },
];
const label = (k: string) => TOOLS.find((t) => t.key === k)?.label ?? k;

const scheduleLabel = (a: Pick<Agent, 'schedule' | 'hour' | 'minute' | 'weekday'>) => {
  const at = `${String(a.hour).padStart(2, '0')}:${String(a.minute).padStart(2, '0')}`;
  return { off: 'Only when asked', hourly: a.minute ? `Every hour at ${a.minute} minutes past` : 'Every hour, on the hour', daily: `Every day at ${at}`, weekly: `Every ${WEEKDAYS[a.weekday]} at ${at}` }[a.schedule];
};

const base = (over: Partial<Agent>): Agent => {
  const a = { id: '', name: '', job: '', tools: [], enabled: false, schedule: 'off', hour: 8, minute: 0, weekday: 0, next_run_at: null, last_run_at: null, starter: false, updated_by: null, updated_at: ago(30), last_run: null, schedule_label: '', ...over } as Agent;
  a.schedule_label = scheduleLabel(a);
  return a;
};

let agents: Agent[] = [
  base({
    id: 'ag-analyst',
    name: 'Daily analyst',
    starter: true,
    enabled: true,
    schedule: 'daily',
    hour: 7,
    next_run_at: new Date(now + 15 * 3600_000).toISOString(),
    last_run_at: ago(3),
    tools: ['platform_figures', 'rides_by_state', 'drivers_by_state', 'unanswered_requests', 'recent_messages', 'email_team_report'],
    job: "Every morning, review yesterday on Sabi Ride and email the team a short report.\n1. Get yesterday's headline figures and compare them with the period before.\n2. Look at rides by state and ride requests where no driver was found.\n3. Check drivers by state against where requests went unanswered.\n4. Email the team a report with a one-line headline, the key numbers, the states with the most unanswered requests, anything unusual, and one to three practical suggestions.",
  }),
  base({
    id: 'ag-supply',
    name: 'Driver supply',
    starter: true,
    schedule: 'hourly',
    minute: 5,
    tools: ['unanswered_requests', 'drivers_by_state', 'count_audience', 'recent_messages', 'list_templates', 'draft_message'],
    job: 'Every hour, check whether passengers are going without drivers, and draft a call for drivers where it is needed. A state needs drivers if it had 3 or more requests with no driver in the last 3 hours and fewer than 5 drivers online now. Draft an SMS and push to offline drivers in that state. Skip a state that had a call in the last 6 hours, and do not send between 23:00 and 05:00.',
  }),
  base({
    id: 'ag-winback',
    name: 'Win-back',
    starter: true,
    schedule: 'weekly',
    hour: 10,
    tools: ['count_audience', 'recent_messages', 'list_templates', 'live_discounts', 'draft_message', 'platform_figures'],
    job: 'Every Monday, invite passengers who have gone quiet to ride again. Count passengers with no ride in the last 30 days, check a win-back message was not already made in the last 14 days, and draft one friendly push using {first_name}. Only mention a discount code if one is live and open to everyone.',
  }),
];

const analystSteps: Step[] = [
  { type: 'schedule', text: 'It is time for your scheduled run.', at: ago(3) },
  { type: 'tool', tool: 'platform_figures', label: 'Headline figures', args: { period: 'yesterday' }, result: { rides: { total: 412, completed: 371, cancelled: 29, completion_rate_percent: 90.0 }, rides_previous_period: { total: 388, completed: 341 }, ride_requests_no_driver_found: 37, drivers_online_now: 58 }, failed: false },
  { type: 'tool', tool: 'unanswered_requests', label: 'Requests with no driver', args: { period: 'yesterday' }, result: { total: 37, by_state: { Lagos: 19, FCT: 11, Rivers: 7 }, by_hour_of_day_lagos: { '07:00': 9, '08:00': 12, '18:00': 8 } }, failed: false },
  { type: 'tool', tool: 'drivers_by_state', label: 'Drivers by state', args: {}, result: { by_state: { Lagos: { drivers: 240, online_now: 31 }, FCT: { drivers: 96, online_now: 9 }, Rivers: { drivers: 41, online_now: 3 } } }, failed: false },
  { type: 'tool', tool: 'email_team_report', label: 'Email the team a report', args: { subject: 'Sabi Ride: yesterday in brief' }, result: { sent_to_team_members: 4 }, failed: false },
  {
    type: 'agent',
    text: "Yesterday: 412 rides (up 6% on the day before), 90% completed.\n\n37 requests found no driver: Lagos 19, FCT 11, Rivers 7, mostly 07:00–09:00 and around 18:00. Rivers had only 3 drivers online for 7 unanswered requests.\n\nSuggestions: ask Rivers drivers to be online for the morning rush; consider a morning online-time bonus in FCT.\n\nI emailed this report to the team (4 people).",
    at: ago(2.95),
  },
];

let runs: Run[] = [
  {
    id: 'run-1',
    agent: { id: 'ag-analyst', name: 'Daily analyst' },
    trigger: 'schedule',
    status: 'done',
    started_by: null,
    actions: [{ kind: 'team_email', id: null, label: "Emailed the team 'Sabi Ride: yesterday in brief' (4 sent)", at: ago(2.95) }],
    turns: 1,
    model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    tokens: 6120,
    error: null,
    created_at: ago(3),
    updated_at: ago(2.95),
    summary: 'Yesterday: 412 rides (up 6% on the day before), 90% completed. 37 requests found no driver…',
    asked: '',
    steps: analystSteps,
  },
  {
    id: 'run-0',
    agent: { id: 'ag-analyst', name: 'Daily analyst' },
    trigger: 'schedule',
    status: 'failed',
    started_by: null,
    actions: [],
    turns: 1,
    model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    tokens: 0,
    error: 'NVIDIA took too long to answer. Try again in a minute.',
    created_at: ago(27),
    updated_at: ago(27),
    summary: '',
    asked: '',
    steps: [{ type: 'schedule', text: 'It is time for your scheduled run.', at: ago(27) }],
  },
];
agents = agents.map((a) => (a.id === 'ag-analyst' ? { ...a, last_run: { id: 'run-1', status: 'done', trigger: 'schedule', created_at: ago(3), error: null } } : a));

let used = 7;
let seq = 10;

function page<T>(rows: T[], p: Record<string, unknown>): Paginated<T> {
  const size = Number(p.page_size ?? 20);
  const n = Math.max(1, Number(p.page ?? 1));
  return { count: rows.length, page: n, page_size: size, total_pages: Math.max(1, Math.ceil(rows.length / size)), results: rows.slice((n - 1) * size, n * size), facets: {} } as Paginated<T>;
}

/** A pretend answer, so the chat can be tried without a model. */
function fakeAnswer(agent: Agent, text: string): { steps: Step[]; actions: Run['actions'] } {
  const t = text.toLowerCase();
  if (agent.tools.includes('draft_message') && /draft|push|sms|message|remind/.test(t)) {
    return {
      steps: [
        { type: 'tool', tool: 'count_audience', label: label('count_audience'), args: { audience: { type: 'inactive_passengers', days: 30, state: 'Lagos' } }, result: { audience: 'Passengers in Lagos with no ride in the last 30 days', people: 312, reachable_by_push: 254 }, failed: false },
        { type: 'tool', tool: 'draft_message', label: label('draft_message'), args: { title: 'Lagos win-back', channels: ['push'], push_title: 'We miss you, {first_name}', push_body: 'Your next Sabi ride is a tap away. Book now and get there on time.' }, result: { drafted: true, status: 'Waiting for a person to approve it in Messages. It has NOT been sent.', recipients: 312 }, failed: false },
        { type: 'agent', text: "I drafted a push for the 312 passengers in Lagos with no ride in the last 30 days (254 can get push).\n\nTitle: We miss you, {first_name}\nBody: Your next Sabi ride is a tap away. Book now and get there on time.\n\nIt is waiting for approval in Messages. Nothing has been sent.", at: new Date().toISOString() },
      ],
      actions: [{ kind: 'message', id: 'msg-x', label: "Drafted '[AI · " + agent.name + "] Lagos win-back' for passengers in lagos with no ride in the last 30 days (312 people)", at: new Date().toISOString() }],
    };
  }
  return {
    steps: [
      { type: 'tool', tool: 'platform_figures', label: label('platform_figures'), args: { period: 'today' }, result: { rides: { total: 186, completed: 158, cancelled: 12, still_open: 16 }, ride_requests_no_driver_found: 14, drivers_online_now: 61 }, failed: false },
      { type: 'agent', text: 'So far today: 186 rides, 158 completed and 16 still going. 14 requests found no driver. 61 drivers are online right now.', at: new Date().toISOString() },
    ],
    actions: [],
  };
}

function finishLater(runId: string, agent: Agent, text: string) {
  setTimeout(() => {
    const { steps, actions } = fakeAnswer(agent, text);
    runs = runs.map((r) => (r.id === runId ? { ...r, status: 'done', steps: [...(r.steps ?? []), ...steps], actions: [...r.actions, ...actions], summary: (steps[steps.length - 1] as { text?: string }).text?.slice(0, 280) ?? '', tokens: r.tokens + 3400, updated_at: new Date().toISOString() } : r));
    agents = agents.map((a) => (a.id === agent.id ? { ...a, last_run_at: new Date().toISOString(), last_run: { id: runId, status: 'done', trigger: 'chat', created_at: new Date().toISOString(), error: null } } : a));
  }, 2200);
}

export const agentsMock = {
  async settings(): Promise<AgentSettings> {
    await guard();
    return wait({ configured: true, model: 'nvidia/nemotron-3.5-super-vl-120b-a12b', daily_limit: 100, used_today: used, tools: TOOLS });
  },
  async test() {
    await guard();
    return wait({ ok: true, model: 'nvidia/nemotron-3.5-super-vl-120b-a12b', message: 'Connected. The model replied: ready' }, 900);
  },
  async list() {
    await guard();
    return wait({ results: agents });
  },
  async get(id: string) {
    await guard();
    const a = agents.find((x) => x.id === id);
    return a ? wait(a) : fail('Agent not found.', 404);
  },
  async create(body: AgentInput) {
    const me = await guard();
    if (!body.name || body.name.trim().length < 2) return fail('Give the agent a name (2 to 80 characters).');
    if (!body.job || body.job.trim().length < 10) return fail("Describe the agent's job in a sentence or more.");
    const a = base({ ...body, id: `ag-${++seq}`, tools: body.tools ?? TOOLS.filter((t) => t.kind === 'read').map((t) => t.key), updated_by: me.name ?? 'You', updated_at: new Date().toISOString() });
    agents = [...agents, a].sort((x, y) => x.name.localeCompare(y.name));
    return wait(a);
  },
  async update(id: string, body: AgentInput) {
    const me = await guard();
    const cur = agents.find((x) => x.id === id);
    if (!cur) return fail('Agent not found.', 404);
    if (body.name !== undefined && body.name.trim().length < 2) return fail('Give the agent a name (2 to 80 characters).');
    if (body.job !== undefined && body.job.trim().length < 10) return fail("Describe the agent's job in a sentence or more.");
    const next = base({ ...cur, ...body, updated_by: me.name ?? 'You', updated_at: new Date().toISOString() });
    next.next_run_at = next.enabled && next.schedule !== 'off' ? new Date(now + 3600_000).toISOString() : null;
    if (next.enabled && !next.tools.length) return fail('Give the agent at least one tool before switching it on.');
    agents = agents.map((x) => (x.id === id ? next : x));
    return wait(next);
  },
  async runs(agentId: string, p: Record<string, unknown>) {
    await guard();
    return wait(page(runs.filter((r) => r.agent.id === agentId).map(({ steps: _s, ...r }) => r as Run), p));
  },
  async run(runId: string) {
    await guard();
    const r = runs.find((x) => x.id === runId);
    return r ? wait(r) : fail('Conversation not found.', 404);
  },
  async chat(agentId: string, message: string, runId?: string) {
    const me = await guard();
    const agent = agents.find((x) => x.id === agentId);
    if (!agent) return fail('Agent not found.', 404);
    if (!message.trim()) return fail('Type a message for the agent.');
    used += 1;
    const step: Step = { type: 'you', text: message, at: new Date().toISOString() };
    let run: Run;
    if (runId) {
      const cur = runs.find((r) => r.id === runId);
      if (!cur) return fail('Conversation not found.', 404);
      if (cur.status === 'running' || cur.status === 'queued') return fail('The agent is still working on the last message.', 409);
      run = { ...cur, status: 'running', turns: cur.turns + 1, steps: [...(cur.steps ?? []), step], started_by: me.name ?? 'You' };
      runs = runs.map((r) => (r.id === runId ? run : r));
    } else {
      run = { id: `run-${++seq}`, agent: { id: agent.id, name: agent.name }, trigger: 'chat', status: 'running', started_by: me.name ?? 'You', actions: [], turns: 1, model: 'nvidia/nemotron-3.5-super-vl-120b-a12b', tokens: 0, error: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), summary: '', asked: message.slice(0, 200), steps: [step] };
      runs = [run, ...runs];
    }
    finishLater(run.id, agent, message);
    return wait(run);
  },
  async runNow(agentId: string) {
    const me = await guard();
    const agent = agents.find((x) => x.id === agentId);
    if (!agent) return fail('Agent not found.', 404);
    used += 1;
    const run: Run = { id: `run-${++seq}`, agent: { id: agent.id, name: agent.name }, trigger: 'manual', status: 'running', started_by: me.name ?? 'You', actions: [], turns: 1, model: 'nvidia/nemotron-3.5-super-vl-120b-a12b', tokens: 0, error: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), summary: '', asked: '', steps: [{ type: 'schedule', text: 'Run now', at: new Date().toISOString() }] };
    runs = [run, ...runs];
    finishLater(run.id, agent, 'figures');
    return wait(run);
  },
};
