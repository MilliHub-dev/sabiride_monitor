import { useCallback, useEffect, useMemo, useState } from 'react';
import { errorMessage } from '../api/access';
import { RUN_STATUS, TRIGGER, createAgent, getAgentSettings, getAgents, getRuns, runNow, testConnection, updateAgent, type Agent, type AgentSettings, type Run } from '../api/agents';
import { HeaderActions } from '../components/layout/HeaderSlot';
import DataTable, { type Column } from '../components/ui/DataTable';
import { Button, Chip, Modal, Tabs } from '../components/ui/Kit';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';
import AgentForm from './agents/AgentForm';
import Chat from './agents/Chat';
import { Notice } from './pricing/shared';

type Tab = 'chat' | 'history' | 'settings';

function Connection({ s, onTested }: { s: AgentSettings; onTested: () => void }) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <section className="card" style={{ padding: '16px 20px', marginBottom: 16, display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 260 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 4 }}>
          <strong style={{ fontWeight: 600 }}>NVIDIA</strong>
          {s.configured ? <Chip tone="green">Key set</Chip> : <Chip tone="amber">Not set up</Chip>}
        </div>
        <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          {s.configured ? (
            <>
              Model <code>{s.model}</code> · {s.used_today} of {s.daily_limit} agent turns used today
            </>
          ) : (
            <>Put NVIDIA_API_KEY in the backend .env file on the server and restart it. Never paste the key into chat or this panel.</>
          )}
        </div>
        {result && <div style={{ fontSize: 13, marginTop: 6, color: result.ok ? 'var(--color-primary-dark)' : '#B42318' }}>{result.message}</div>}
      </div>
      <Button
        tone="light"
        disabled={!s.configured || testing}
        onClick={async () => {
          setTesting(true);
          try {
            setResult(await testConnection());
            onTested();
          } catch (err) {
            setResult({ ok: false, message: errorMessage(err) });
          } finally {
            setTesting(false);
          }
        }}
      >
        {testing ? 'Testing…' : 'Test connection'}
      </Button>
    </section>
  );
}

function AgentCard({ a, tools, onOpen }: { a: Agent; tools: AgentSettings['tools']; onOpen: () => void }) {
  const acts = a.tools.filter((k) => tools.find((t) => t.key === k)?.kind === 'write');
  return (
    <button onClick={onOpen} className="card" style={{ textAlign: 'left', padding: 18, border: '1px solid var(--color-border)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8, font: 'inherit', color: 'inherit' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{a.name}</span>
        {a.schedule === 'off' ? <Chip>When asked</Chip> : a.enabled ? <Chip tone="green">On</Chip> : <Chip>Off</Chip>}
      </div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.job}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 'auto' }}>
        {a.schedule_label}
        {a.enabled && a.next_run_at ? ` · next ${formatDateTime(a.next_run_at)}` : ''}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <Chip tone="blue">{a.tools.length - acts.length} to look at</Chip>
        {acts.length > 0 && <Chip tone="amber">{acts.length} to act</Chip>}
        {a.last_run && (
          <span style={{ fontSize: 12, color: a.last_run.status === 'failed' ? '#B42318' : 'var(--color-text-muted)', marginLeft: 'auto' }}>
            Last: {RUN_STATUS[a.last_run.status].label.toLowerCase()} {formatDateTime(a.last_run.created_at)}
          </span>
        )}
      </div>
    </button>
  );
}

function History({ agent, onOpen }: { agent: Agent; onOpen: (r: Run) => void }) {
  const fetcher = useMemo(() => getRuns(agent.id), [agent.id]);
  const list = useFilteredList<Run>(fetcher, { trigger: 'all' });
  const columns: Column<Run>[] = [
    { key: 'when', header: 'When', render: (r) => formatDateTime(r.created_at) },
    { key: 'how', header: 'How', render: (r) => (r.trigger === 'chat' && r.started_by ? `Chat · ${r.started_by}` : TRIGGER[r.trigger]) },
    { key: 'what', header: 'What happened', render: (r) => <span style={{ fontSize: 13 }}>{r.error ? <span style={{ color: '#B42318' }}>{r.error}</span> : r.asked ? `“${r.asked}”` : r.summary || '-'}</span> },
    { key: 'did', header: 'It did', render: (r) => (r.actions.length ? r.actions.map((a, i) => <div key={i} style={{ fontSize: 12 }}>{a.label}</div>) : <span style={{ color: 'var(--color-text-muted)' }}>Nothing</span>) },
    { key: 'status', header: 'Status', render: (r) => <Chip tone={RUN_STATUS[r.status].tone}>{RUN_STATUS[r.status].label}</Chip> },
  ];
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {(['all', 'chat', 'schedule', 'manual'] as const).map((k) => (
          <button key={k} className={`pill-btn${list.filters.trigger === k ? ' dark' : ''}`} onClick={() => list.setFilter('trigger', k)}>
            {k === 'all' ? 'All' : TRIGGER[k]}
          </button>
        ))}
      </div>
      <DataTable columns={columns} rows={list.rows} rowKey={(r) => r.id} loading={list.loading} error={list.error} emptyMessage="Nothing yet." page={list.page} totalPages={list.totalPages} count={list.count} onPageChange={list.setPage} onRowClick={onOpen} />
    </div>
  );
}

function AgentView({ agent, settings, onBack, onChanged }: { agent: Agent; settings: AgentSettings; onBack: () => void; onChanged: (a: Agent) => void }) {
  const [tab, setTab] = useState<Tab>('chat');
  const [runId, setRunId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <Button small tone="light" onClick={onBack}>
          ← All agents
        </Button>
        <h2 style={{ fontSize: 20, margin: 0 }}>{agent.name}</h2>
        {agent.schedule === 'off' ? <Chip>Only when asked</Chip> : agent.enabled ? <Chip tone="green">On · {agent.schedule_label}</Chip> : <Chip>Off · {agent.schedule_label}</Chip>}
        <span style={{ marginLeft: 'auto' }}>
          <Button
            tone="light"
            disabled={!settings.configured || starting || !agent.tools.length}
            title="Do its job once now, as if its scheduled time had come"
            onClick={async () => {
              setStarting(true);
              try {
                const r = await runNow(agent.id);
                setRunId(r.id);
                setTab('chat');
                toast.success(`${agent.name} is working.`);
              } catch (err) {
                toast.error(errorMessage(err));
              } finally {
                setStarting(false);
              }
            }}
          >
            Run now
          </Button>
        </span>
      </div>
      <Tabs
        tabs={[
          { key: 'chat', label: 'Chat' },
          { key: 'history', label: 'History' },
          { key: 'settings', label: 'Job & settings' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'chat' && <Chat agent={agent} runId={runId} onRunChange={setRunId} ready={settings.configured} />}
      {tab === 'history' && (
        <History
          agent={agent}
          onOpen={(r) => {
            setRunId(r.id);
            setTab('chat');
          }}
        />
      )}
      {tab === 'settings' && (
        <section className="card" style={{ padding: 22 }}>
          <AgentForm
            key={agent.updated_at ?? agent.id}
            agent={agent}
            tools={settings.tools}
            onSave={async (body) => {
              const next = await updateAgent(agent.id, body);
              toast.success('Saved.');
              onChanged(next);
            }}
          />
          {agent.updated_by && (
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>
              Last changed by {agent.updated_by}, {formatDateTime(agent.updated_at)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

/** AI agents: assistants that read Sabi Ride's figures and draft messages for approval. */
export default function Agents() {
  const [settings, setSettings] = useState<AgentSettings | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([getAgentSettings(), getAgents()]);
      setSettings(s);
      setAgents(a.results);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Notice tone="danger">{error}</Notice>;
  if (!settings) return <div style={{ color: 'var(--color-text-muted)', padding: 20 }}>Loading…</div>;

  const open = agents.find((a) => a.id === openId);
  const replace = (a: Agent) => setAgents((list) => list.map((x) => (x.id === a.id ? a : x)));

  return (
    <div>
      <HeaderActions>
        <Button tone="green" onClick={() => setCreating(true)}>
          New agent
        </Button>
      </HeaderActions>
      <Connection s={settings} onTested={load} />
      {open ? (
        <AgentView agent={open} settings={settings} onBack={() => (setOpenId(null), load())} onChanged={replace} />
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
            {agents.map((a) => (
              <AgentCard key={a.id} a={a} tools={settings.tools} onOpen={() => setOpenId(a.id)} />
            ))}
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 12, lineHeight: 1.5 }}>
            Agents only see counts and totals, never names, phone numbers or emails. Anything they draft for drivers or passengers waits for approval in Messages. They can't touch money, accounts, prices or roles. To stop an agent, switch it off; its history stays.
          </div>
        </>
      )}
      {creating && (
        <Modal title="New agent" onClose={() => setCreating(false)} width={760}>
          <AgentForm
            tools={settings.tools}
            onCancel={() => setCreating(false)}
            onSave={async (body) => {
              const a = await createAgent(body);
              toast.success(`Created ${a.name}.`);
              setCreating(false);
              setAgents((list) => [...list, a].sort((x, y) => x.name.localeCompare(y.name)));
              setOpenId(a.id);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
