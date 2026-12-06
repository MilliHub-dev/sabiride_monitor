import { useState } from 'react';
import { errorMessage } from '../../api/access';
import { WEEKDAYS, type Agent, type AgentInput, type Schedule, type ToolInfo } from '../../api/agents';
import { Button, Field, inputStyle } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { textareaStyle } from '../messages/shared';
import { Notice, Toggle } from '../pricing/shared';

const SCHEDULES: [Schedule, string][] = [
  ['off', 'Only when asked'],
  ['hourly', 'Every hour'],
  ['daily', 'Every day'],
  ['weekly', 'Every week'],
];

const pad = (n: number) => String(n).padStart(2, '0');

/** Name, job, tools and schedule: used to create an agent and to change one. */
export default function AgentForm({ agent, tools, onSave, onCancel }: { agent?: Agent; tools: ToolInfo[]; onSave: (body: AgentInput) => Promise<void>; onCancel?: () => void }) {
  const [name, setName] = useState(agent?.name ?? '');
  const [job, setJob] = useState(agent?.job ?? '');
  const [picked, setPicked] = useState<Set<string>>(new Set(agent?.tools ?? tools.filter((t) => t.kind === 'read' && !t.test_data).map((t) => t.key)));
  const [schedule, setSchedule] = useState<Schedule>(agent?.schedule ?? 'off');
  const [hour, setHour] = useState(agent?.hour ?? 8);
  const [minute, setMinute] = useState(agent?.minute ?? 0);
  const [weekday, setWeekday] = useState(agent?.weekday ?? 0);
  const [enabled, setEnabled] = useState(agent?.enabled ?? false);
  const [busy, setBusy] = useState(false);

  const flip = (k: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const group = (kind: 'read' | 'write', title: string, note: string) => (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{title}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 8 }}>{note}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 8 }}>
        {tools
          .filter((t) => t.kind === kind)
          .map((t) => (
            <label key={t.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', borderRadius: 12, border: `1px solid ${picked.has(t.key) ? 'var(--color-primary)' : 'var(--color-border)'}`, background: picked.has(t.key) ? 'var(--color-primary-light)' : 'var(--color-surface)', cursor: 'pointer' }}>
              <input type="checkbox" checked={picked.has(t.key)} onChange={() => flip(t.key)} style={{ marginTop: 3, accentColor: 'var(--color-primary)' }} />
              <span>
                <span style={{ fontSize: 14, fontWeight: 500 }}>{t.label}</span>
                {t.test_data && <span style={{ marginLeft: 6, fontSize: 11, padding: '1px 6px', borderRadius: 6, background: '#FEF0C7', color: '#93370D' }}>Test data</span>}
                <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{t.help}</span>
              </span>
            </label>
          ))}
      </div>
    </div>
  );

  const save = async () => {
    setBusy(true);
    try {
      await onSave({ name: name.trim(), job: job.trim(), tools: tools.filter((t) => picked.has(t.key)).map((t) => t.key), schedule, hour, minute, weekday, enabled });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const select = { ...inputStyle, width: 'auto', minWidth: 90 };

  return (
    <div>
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} style={inputStyle} placeholder="e.g. Weekend promoter" />
      </Field>
      <Field label="Its job, in plain words" hint="Say what to look at, when to act, what to write and what to avoid. Numbered steps work well.">
        <textarea rows={8} value={job} onChange={(e) => setJob(e.target.value)} maxLength={4000} style={textareaStyle} placeholder="e.g. Every Friday, check which states had the most requests with no driver this week, and draft an SMS asking offline drivers there to be online on Saturday morning." />
      </Field>

      <div style={{ fontSize: 14, fontWeight: 600, margin: '6px 0 10px' }}>What it may use</div>
      {group('read', 'Can look at', 'Counts and totals only. It never sees names, phone numbers or emails.')}
      {group('write', 'Can do', 'Messages it drafts always wait for someone to approve them in Messages. It can never touch money, accounts, prices or roles.')}

      <div style={{ fontSize: 14, fontWeight: 600, margin: '6px 0 10px' }}>When it runs by itself</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }} role="radiogroup" aria-label="Schedule">
        {SCHEDULES.map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={schedule === k} className={`pill-btn${schedule === k ? ' dark' : ''}`} onClick={() => setSchedule(k)}>
            {l}
          </button>
        ))}
      </div>
      {schedule !== 'off' && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14, fontSize: 14 }}>
          {schedule === 'weekly' && (
            <>
              On
              <select aria-label="Day" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))} style={select}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </>
          )}
          {schedule === 'hourly' ? 'At' : 'at'}
          {schedule !== 'hourly' && (
            <select aria-label="Hour" value={hour} onChange={(e) => setHour(Number(e.target.value))} style={select}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {pad(h)}
                </option>
              ))}
            </select>
          )}
          {schedule !== 'hourly' && ':'}
          <select aria-label="Minute" value={minute} onChange={(e) => setMinute(Number(e.target.value))} style={select}>
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
              <option key={m} value={m}>
                {pad(m)}
              </option>
            ))}
          </select>
          {schedule === 'hourly' ? 'minutes past each hour' : 'Lagos time'}
        </div>
      )}
      {schedule !== 'off' && <Toggle checked={enabled} onChange={setEnabled} label="Switched on" hint="Off: it doesn't run on its schedule. You can still chat with it." />}
      {schedule !== 'off' && enabled && !picked.size && <Notice tone="warn">Give it at least one tool before switching it on.</Notice>}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
        {onCancel && (
          <Button tone="light" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button tone="green" disabled={busy || name.trim().length < 2 || job.trim().length < 10} onClick={save}>
          {agent ? 'Save changes' : 'Create agent'}
        </Button>
      </div>
    </div>
  );
}
