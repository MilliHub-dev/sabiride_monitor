import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { errorMessage } from '../api/access';
import { getStates, getSummary, getTemplates, type Person, type StatesInfo, type Summary, type Template } from '../api/messaging';
import { HeaderActions } from '../components/layout/HeaderSlot';
import Icon, { type IconName } from '../components/ui/Icon';
import { Tabs } from '../components/ui/Kit';
import { PERM, useCan } from '../hooks/useCan';
import Alerts from './messages/Alerts';
import Compose, { type Draft } from './messages/Compose';
import Outbox from './messages/Outbox';
import Templates from './messages/Templates';

type Tab = 'compose' | 'outbox' | 'templates' | 'alerts';

function Tile({ icon, label, value, note, accent }: { icon: IconName; label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <section className="card" style={{ padding: 18, display: 'flex', gap: 14, alignItems: 'center', background: accent ? '#050505' : undefined, color: accent ? '#fff' : undefined }}>
      <span style={{ width: 42, height: 42, borderRadius: '50%', background: accent ? 'var(--color-primary)' : 'var(--color-surface-2)', color: accent ? '#fff' : 'var(--color-text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={19} />
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, opacity: 0.7 }}>{label}</div>
        <div style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.2 }}>{value}</div>
        {note && <div style={{ fontSize: 12, opacity: 0.65 }}>{note}</div>}
      </div>
    </section>
  );
}

export default function Messages() {
  const can = useCan();
  const canSend = can(PERM.messagesSend);
  // People ticked on the Drivers / Passengers pages arrive here.
  const preset = ((useLocation().state as { people?: Person[] } | null)?.people) ?? null;
  const [tab, setTab] = useState<Tab>(canSend ? 'compose' : 'outbox');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [states, setStates] = useState<StatesInfo | null>(null);
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Template | 'new' | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(() => {
    getSummary()
      .then((s) => (setSummary(s), setError(null)))
      .catch((err) => setError(errorMessage(err, 'Could not load messages. Check the connection and try again.')));
  }, []);
  const loadTemplates = useCallback(() => {
    getTemplates().then(setTemplates).catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    loadSummary();
    loadTemplates();
    getStates().then(setStates).catch(() => setStates(null));
  }, [loadSummary, loadTemplates]);

  const today = summary?.today ?? {};
  const sentToday = (['push', 'sms', 'email'] as const).reduce((n, c) => n + (today[c]?.sent ?? 0), 0);
  const failedToday = (['push', 'sms', 'email'] as const).reduce((n, c) => n + (today[c]?.failed ?? 0), 0);

  const tabs: { key: Tab; label: string; count?: number }[] = [
    ...(canSend ? [{ key: 'compose' as Tab, label: 'Send a message' }] : []),
    { key: 'outbox', label: 'Outbox', count: summary ? summary.waiting_approval + summary.scheduled : undefined },
    { key: 'templates', label: 'Templates', count: templates?.length },
    { key: 'alerts', label: 'Automatic alerts' },
  ];

  return (
    <div style={{ padding: '0 18px 24px' }}>
      <HeaderActions>
        {tab === 'templates' && canSend && (
          <button className="pill-btn dark" onClick={() => setEditingTemplate('new')}>
            <span className="pill-icon">+</span>
            New template
          </button>
        )}
        {tab === 'outbox' && canSend && (
          <button className="pill-btn dark" onClick={() => setTab('compose')}>
            <span className="pill-icon">+</span>
            New message
          </button>
        )}
      </HeaderActions>

      {error && (
        <div className="card" style={{ padding: 16, marginBottom: 14, borderColor: '#F8C9C9', background: '#FFF7F7', color: '#B42318' }}>
          {error}
        </div>
      )}

      <div className="msg-tiles">
        <Tile icon="bell" label="Waiting for approval" value={summary ? String(summary.waiting_approval) : '-'} note={summary?.can_approve && summary.waiting_approval ? 'Open the Outbox to review' : undefined} accent={!!summary?.waiting_approval && summary.can_approve} />
        <Tile icon="messages" label="Scheduled" value={summary ? String(summary.scheduled) : '-'} note="Including repeating messages" />
        <Tile icon="arrowUp" label="Delivered today" value={summary ? sentToday.toLocaleString() : '-'} note={summary ? `${(today.push?.sent ?? 0).toLocaleString()} push · ${(today.sms?.sent ?? 0).toLocaleString()} SMS · ${(today.email?.sent ?? 0).toLocaleString()} email${failedToday ? ` · ${failedToday} failed` : ''}` : undefined} />
        <Tile icon="rides" label="Rides nobody took today" value={summary ? String(summary.unanswered_today) : '-'} note="Requests that timed out" />
      </div>

      <Tabs<Tab> tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'compose' && canSend && (
        <Compose
          summary={summary}
          states={states}
          templates={templates ?? []}
          draft={draft}
          preset={preset}
          onSent={() => {
            setDraft(null);
            loadSummary();
            setRefreshKey((k) => k + 1);
            setTab('outbox');
          }}
        />
      )}
      {tab === 'outbox' && <Outbox refreshKey={refreshKey} onChanged={loadSummary} />}
      {tab === 'templates' && (
        <Templates
          templates={templates}
          fillIns={Object.keys(summary?.fill_ins ?? {})}
          canEdit={canSend}
          editing={editingTemplate}
          setEditing={setEditingTemplate}
          onChanged={loadTemplates}
          onUse={(t) => {
            setDraft({ channel: t.channel, subject: t.subject, body: t.body, name: t.name });
            setTab('compose');
          }}
        />
      )}
      {tab === 'alerts' && <Alerts smsReady={summary?.sms_ready ?? true} driversWithoutState={summary?.drivers_without_state ?? null} />}
    </div>
  );
}
