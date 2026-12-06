import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../../api/access';
import { getRun, sendChat, type Agent, type Run, type Step } from '../../api/agents';
import { Button } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { textareaStyle } from '../messages/shared';
import { Notice } from '../pricing/shared';

const SUGGESTIONS = ['How did yesterday go compared with the day before?', 'Where are passengers waiting without drivers today?', "Draft a push for Lagos passengers who haven't ridden in 30 days."];

const busy = (r: Run | null) => !!r && (r.status === 'queued' || r.status === 'running');

function argText(args: Record<string, unknown>) {
  const a = args as { period?: string; audience?: { type?: string; state?: string; days?: number }; title?: string; subject?: string; channel?: string };
  if (a.period) return a.period.replace(/_/g, ' ');
  if (a.title) return `“${a.title}”`;
  if (a.subject) return `“${a.subject}”`;
  if (a.audience?.type) return [a.audience.type.replace(/_/g, ' '), a.audience.state, a.audience.days && `${a.audience.days} days`].filter(Boolean).join(' · ');
  return '';
}

function ToolStep({ s }: { s: Extract<Step, { type: 'tool' }> }) {
  const [open, setOpen] = useState(false);
  const error = s.failed ? String((s.result as { error?: string })?.error ?? 'Failed') : null;
  return (
    <div style={{ margin: '4px 0 4px 6px', fontSize: 13 }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ border: 'none', background: 'none', padding: '2px 0', cursor: 'pointer', color: error ? '#B42318' : 'var(--color-text-secondary)', font: 'inherit', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={{ width: 7, height: 7, borderRadius: 4, background: error ? '#D92D20' : 'var(--color-primary)', flexShrink: 0 }} />
        <span>
          {['draft_message', 'save_template', 'email_team_report', 'control_test_traffic', 'run_test_rides'].includes(s.tool) ? 'Used' : 'Looked at'} <strong style={{ fontWeight: 600 }}>{s.label}</strong>
          {argText(s.args) && <span style={{ color: 'var(--color-text-muted)' }}> · {argText(s.args)}</span>}
          {error && <span>: didn't work ({error})</span>}
        </span>
        <span style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{open ? 'Hide' : 'Details'}</span>
      </button>
      {open && (
        <pre style={{ margin: '6px 0 6px 15px', padding: 12, borderRadius: 10, background: 'var(--color-surface-2)', fontSize: 12, lineHeight: 1.45, overflow: 'auto', maxHeight: 280, whiteSpace: 'pre-wrap' }}>
          {JSON.stringify({ asked_for: s.args, got_back: s.result }, null, 2)}
        </pre>
      )}
    </div>
  );
}

/** Models sometimes slip into markdown: show **bold** as bold and drop heading marks. */
function Rich({ text }: { text: string }) {
  const clean = text.replace(/^#{1,6}\s+/gm, '');
  return (
    <>
      {clean.split(/(\*\*[^*\n]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={i} style={{ fontWeight: 600 }}>
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

function Bubble({ s }: { s: Step }) {
  if (s.type === 'tool') return <ToolStep s={s} />;
  if (s.type === 'schedule')
    return (
      <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--color-text-muted)', margin: '10px 0' }}>
        {s.text === 'Run now' ? 'Run now' : 'Scheduled run'} · {formatDateTime(s.at)}
      </div>
    );
  const mine = s.type === 'you';
  return (
    <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', margin: '10px 0' }}>
      <div style={{ maxWidth: '78%', padding: '10px 14px', borderRadius: 16, borderBottomRightRadius: mine ? 4 : 16, borderBottomLeftRadius: mine ? 16 : 4, background: mine ? '#111' : 'var(--color-surface)', color: mine ? '#fff' : 'inherit', border: mine ? 'none' : '1px solid var(--color-border)', fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{mine ? s.text : <Rich text={s.text} />}</div>
    </div>
  );
}

/** Talk to one agent, or read back one of its conversations. */
export default function Chat({ agent, runId, onRunChange, ready }: { agent: Agent; runId: string | null; onRunChange: (id: string | null) => void; ready: boolean }) {
  const [run, setRun] = useState<Run | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!runId) {
      setRun(null);
      return;
    }
    if (run?.id === runId) return;
    getRun(runId)
      .then(setRun)
      .catch((err) => toast.error(errorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  // While the agent works, check back every two seconds.
  useEffect(() => {
    if (!busy(run)) return;
    const id = window.setInterval(() => {
      getRun(run!.id)
        .then(setRun)
        .catch(() => undefined);
    }, 2000);
    return () => window.clearInterval(id);
  }, [run]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [run?.steps?.length, run?.status]);

  const send = async (message: string) => {
    if (!message.trim()) return;
    setSending(true);
    try {
      const r = await sendChat(agent.id, message.trim(), run?.id);
      setRun(r);
      setText('');
      onRunChange(r.id);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const drafted = run?.actions.filter((a) => a.kind === 'message') ?? [];

  return (
    <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column', minHeight: 460 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 18px', borderBottom: '1px solid var(--color-border)', fontSize: 13, color: 'var(--color-text-muted)' }}>
        <span>{run ? `Started ${formatDateTime(run.created_at)}${run.started_by ? ` · ${run.started_by}` : ''}` : 'New conversation'}</span>
        {run && (
          <Button small tone="light" disabled={busy(run)} onClick={() => onRunChange(null)}>
            New conversation
          </Button>
        )}
      </div>

      <div style={{ flex: 1, padding: '8px 18px', overflowY: 'auto', maxHeight: '58vh' }}>
        {!run && (
          <div style={{ padding: '24px 0', textAlign: 'center' }}>
            <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 6 }}>Ask {agent.name} something</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 14 }}>It works from Sabi Ride's figures. Anything it drafts waits for approval.</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {SUGGESTIONS.map((s) => (
                <button key={s} className="pill-btn" disabled={!ready || sending} onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {run?.steps?.map((s, i) => <Bubble key={i} s={s} />)}
        {busy(run) && (
          <div style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: '10px 0' }} aria-live="polite">
            {agent.name} is working… this can take up to a minute.
          </div>
        )}
        {run?.status === 'failed' && run.error && <Notice tone="danger">{run.error}</Notice>}
        {drafted.length > 0 && !busy(run) && (
          <Notice tone="info">
            {drafted.length === 1 ? 'One message is' : `${drafted.length} messages are`} waiting for approval. Nothing has been sent. <Link to="/messages">Review in Messages</Link>
          </Notice>
        )}
        <div ref={end} />
      </div>

      <div style={{ borderTop: '1px solid var(--color-border)', padding: 14, display: 'flex', gap: 10, alignItems: 'flex-end' }}>
        <textarea
          aria-label={`Message to ${agent.name}`}
          rows={2}
          value={text}
          maxLength={2000}
          disabled={!ready}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (!busy(run) && !sending) send(text);
            }
          }}
          placeholder={ready ? 'Type an instruction or a question. Enter sends, Shift+Enter for a new line.' : 'Set up the NVIDIA key first (see the top of this page).'}
          style={{ ...textareaStyle, flex: 1 }}
        />
        <Button tone="green" disabled={!ready || sending || busy(run) || !text.trim()} onClick={() => send(text)}>
          Send
        </Button>
      </div>
    </div>
  );
}
