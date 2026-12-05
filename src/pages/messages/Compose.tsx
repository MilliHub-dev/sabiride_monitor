import { useEffect, useMemo, useState } from 'react';
import { errorMessage } from '../../api/access';
import {
  CHANNELS,
  createMessage,
  previewAudience,
  searchPeople,
  smsParts,
  testSend,
  type Audience,
  type AudienceType,
  type Channel,
  type Content,
  type Person,
  type Reach,
  type Repeat,
  type StatesInfo,
  type Summary,
  type Template,
} from '../../api/messaging';
import Icon, { type IconName } from '../../components/ui/Icon';
import { Button, Chip, Field, inputStyle } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { EmailPreview, Notice, PreviewLabel, PushPreview, SmsPreview, TextBox, toLocalInput } from './shared';

const WHO: { key: AudienceType; label: string; icon: IconName }[] = [
  { key: 'all_drivers', label: 'All drivers', icon: 'drivers' },
  { key: 'drivers_in_state', label: 'Drivers in a state', icon: 'map' },
  { key: 'all_passengers', label: 'All passengers', icon: 'passengers' },
  { key: 'passengers_in_state', label: 'Passengers in a state', icon: 'map' },
  { key: 'selected', label: 'Pick people', icon: 'users' },
];

const EMPTY: Required<Content> = { email: { subject: '', body: '' }, sms: { body: '' }, push: { title: '', body: '' } };

export interface Draft {
  channel: Channel;
  subject: string;
  body: string;
  name: string;
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'inline-flex', gap: 2, padding: 3, borderRadius: 999, background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}>
      {options.map((o) => (
        <button
          key={o.key}
          role="radio"
          aria-checked={value === o.key}
          type="button"
          onClick={() => onChange(o.key)}
          style={{ border: 'none', borderRadius: 999, padding: '6px 13px', font: 'inherit', fontSize: 13, cursor: 'pointer', background: value === o.key ? '#111' : 'transparent', color: value === o.key ? '#fff' : 'var(--color-text-secondary)' }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Compose({
  summary,
  states,
  templates,
  draft,
  preset,
  onSent,
}: {
  summary: Summary | null;
  states: StatesInfo | null;
  templates: Template[];
  draft: Draft | null;
  preset?: Person[] | null;
  onSent: () => void;
}) {
  const [title, setTitle] = useState('');
  const [who, setWho] = useState<AudienceType>('all_drivers');
  const [online, setOnline] = useState<'any' | 'online' | 'offline'>('any');
  const [driverType, setDriverType] = useState<'any' | 'ride' | 'dispatch'>('any');
  const [stateName, setStateName] = useState('Lagos');
  const [picked, setPicked] = useState<Person[]>([]);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Person[]>([]);
  const [channels, setChannels] = useState<Channel[]>(['push']);
  const [content, setContent] = useState<Required<Content>>(structuredClone(EMPTY));
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [sendAt, setSendAt] = useState(() => toLocalInput(new Date(Date.now() + 3600_000)));
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [reach, setReach] = useState<Reach | null>(null);
  const [reachError, setReachError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A template picked on the Templates tab arrives as a draft.
  useEffect(() => {
    if (!draft) return;
    setChannels((c) => (c.includes(draft.channel) ? c : [...c, draft.channel]));
    setContent((c) => ({
      ...c,
      [draft.channel]: draft.channel === 'email' ? { subject: draft.subject, body: draft.body } : draft.channel === 'push' ? { title: draft.subject, body: draft.body } : { body: draft.body },
    }));
    setTitle((t) => t || draft.name);
  }, [draft]);

  useEffect(() => {
    if (!preset?.length) return;
    setWho('selected');
    setPicked(preset);
  }, [preset]);

  const isDrivers = who === 'all_drivers' || who === 'drivers_in_state';
  const audience: Audience = useMemo(() => {
    if (who === 'selected') return { type: who, user_ids: picked.map((p) => p.id) };
    return { type: who, online, ...(isDrivers ? { driver_type: driverType } : {}), ...(who.endsWith('_in_state') ? { state: stateName } : {}) };
  }, [who, online, driverType, stateName, picked, isDrivers]);

  useEffect(() => {
    if (who === 'selected' && !picked.length) {
      setReach(null);
      setReachError(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      previewAudience(audience)
        .then((r) => live && (setReach(r), setReachError(null)))
        .catch((err) => live && (setReach(null), setReachError(errorMessage(err))));
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [audience, who, picked.length]);

  useEffect(() => {
    if (query.trim().length < 2) return setFound([]);
    let live = true;
    const t = setTimeout(() => searchPeople(query.trim()).then((r) => live && setFound(r)).catch(() => live && setFound([])), 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);

  const fillIns = Object.keys(summary?.fill_ins ?? { first_name: '', last_name: '', full_name: '', state: '' });
  const toggleChannel = (c: Channel) => setChannels((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  const set = <C extends Channel>(c: C, part: Partial<Required<Content>[C]>) => setContent((cur) => ({ ...cur, [c]: { ...cur[c], ...part } }));
  const applyTemplate = (c: Channel, id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    if (c === 'email') set('email', { subject: t.subject, body: t.body });
    if (c === 'push') set('push', { title: t.subject, body: t.body });
    if (c === 'sms') set('sms', { body: t.body });
  };

  const payloadContent = (): Content => Object.fromEntries(channels.map((c) => [c, content[c]])) as Content;
  const ordered = CHANNELS.filter((c) => channels.includes(c.key));
  const later = when === 'later' || repeat !== 'none';
  const needsApproval = reach?.needs_approval ?? false;
  const smsWarning = channels.includes('sms') && !summary?.sms_ready;

  const reset = () => {
    setTitle('');
    setContent(structuredClone(EMPTY));
    setPicked([]);
    setRepeat('none');
    setWhen('now');
  };

  const submit = async () => {
    if (needsApproval === false && !later && reach && !window.confirm(`Send to ${reach.total.toLocaleString()} ${reach.total === 1 ? 'person' : 'people'} now?`)) return;
    setBusy(true);
    try {
      const m = await createMessage({
        title,
        channels,
        audience,
        content: payloadContent(),
        repeat,
        send_at: later ? new Date(sendAt).toISOString() : null,
      });
      if (m.status === 'pending_approval') toast.success('Sent for approval. Someone with approval rights must release it.');
      else if (m.status === 'scheduled') toast.success(`Scheduled for ${formatDateTime(m.next_run_at ?? m.send_at)}`);
      else toast.success('Sending now. Results appear in the Outbox.');
      reset();
      onSent();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const r = await testSend(channels, payloadContent());
      const parts = Object.entries(r.stats).map(([c, s]) => `${c.toUpperCase()}: ${s!.sent ? 'sent' : s!.skipped ? 'no address on your account' : 'failed'}`);
      toast.success(`Test sent to you - ${parts.join(', ')}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const action = needsApproval ? 'Submit for approval' : later ? 'Schedule' : 'Send now';
  const channelTemplates = (c: Channel) => templates.filter((t) => t.channel === c);

  return (
    <div className="msg-grid">
      <section className="card" style={{ padding: 22 }}>
        <Field label="Name (only the team sees this)">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekend bonus reminder" style={inputStyle} />
        </Field>

        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 8 }}>Who gets it</div>
        <div className="msg-choices" style={{ marginBottom: 12 }}>
          {WHO.map((w) => (
            <button
              key={w.key}
              type="button"
              onClick={() => setWho(w.key)}
              aria-pressed={who === w.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '11px 12px',
                borderRadius: 14,
                font: 'inherit',
                fontSize: 14,
                cursor: 'pointer',
                textAlign: 'left',
                border: who === w.key ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                background: who === w.key ? 'var(--color-primary-light)' : 'var(--color-surface)',
                color: 'var(--color-text-primary)',
              }}
            >
              <Icon name={w.icon} size={17} />
              {w.label}
            </button>
          ))}
        </div>

        {who !== 'selected' && (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
            {who.endsWith('_in_state') && (
              <select aria-label="State" value={stateName} onChange={(e) => setStateName(e.target.value)} style={{ ...inputStyle, width: 230, height: 38, cursor: 'pointer' }}>
                {(states?.states ?? [{ name: 'Lagos', drivers: 0, passengers: 0 }]).map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({(isDrivers ? s.drivers : s.passengers).toLocaleString()})
                  </option>
                ))}
              </select>
            )}
            <Segmented label="Online status" value={online} onChange={setOnline} options={[{ key: 'any', label: 'Online or offline' }, { key: 'online', label: 'Online' }, { key: 'offline', label: 'Offline' }]} />
            {isDrivers && <Segmented label="Driver type" value={driverType} onChange={setDriverType} options={[{ key: 'any', label: 'All types' }, { key: 'ride', label: 'Ride' }, { key: 'dispatch', label: 'Dispatch' }]} />}
          </div>
        )}

        {who === 'selected' && (
          <div style={{ marginBottom: 16 }}>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, email or phone" style={inputStyle} aria-label="Search people" />
            {found.length > 0 && (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 12, marginTop: 6, overflow: 'hidden' }}>
                {found.map((p) => {
                  const on = picked.some((x) => x.id === p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPicked((cur) => (on ? cur.filter((x) => x.id !== p.id) : [...cur, p]))}
                      style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 8, padding: '9px 12px', border: 'none', borderBottom: '1px solid var(--color-border)', background: on ? 'var(--color-primary-light)' : 'transparent', font: 'inherit', fontSize: 14, cursor: 'pointer', textAlign: 'left' }}
                    >
                      <span>
                        {p.name} <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>{p.email}</span>
                      </span>
                      <Chip tone={p.kind === 'driver' ? 'dark' : 'grey'}>{p.kind}</Chip>
                    </button>
                  );
                })}
              </div>
            )}
            {picked.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {picked.map((p) => (
                  <button key={p.id} type="button" onClick={() => setPicked((cur) => cur.filter((x) => x.id !== p.id))} title="Remove" style={{ border: 'none', background: 'var(--color-surface-2)', borderRadius: 999, padding: '4px 10px', fontSize: 13, cursor: 'pointer', font: 'inherit' }}>
                    {p.name} ×
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 8 }}>Send by</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {CHANNELS.map((c) => (
            <label key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 999, border: channels.includes(c.key) ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)', background: channels.includes(c.key) ? 'var(--color-primary-light)' : 'var(--color-surface)', cursor: 'pointer', fontSize: 14 }}>
              <input type="checkbox" checked={channels.includes(c.key)} onChange={() => toggleChannel(c.key)} style={{ accentColor: 'var(--color-primary)' }} />
              {c.label}
            </label>
          ))}
        </div>
        {smsWarning && <Notice>SMS is not set up yet, so texts will fail. Add SENDCHAMP_API_KEY to the backend settings.</Notice>}

        {ordered.map(({ key, label }) => (
          <div key={key} style={{ border: '1px solid var(--color-border)', borderRadius: 16, padding: 16, marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <strong style={{ fontSize: 15 }}>{label}</strong>
              {channelTemplates(key).length > 0 && (
                <select aria-label={`Use a ${label} template`} value="" onChange={(e) => applyTemplate(key, e.target.value)} style={{ ...inputStyle, width: 200, height: 34, fontSize: 13, cursor: 'pointer' }}>
                  <option value="">Use a template…</option>
                  {channelTemplates(key).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {key === 'email' && (
              <>
                <Field label="Subject">
                  <TextBox single ariaLabel="Email subject" value={content.email.subject} onChange={(v) => set('email', { subject: v })} />
                </Field>
                <TextBox ariaLabel="Email message" rows={6} value={content.email.body} onChange={(v) => set('email', { body: v })} fillIns={fillIns} placeholder={'Hi {first_name},\n\n…'} />
              </>
            )}
            {key === 'push' && (
              <>
                <Field label="Title">
                  <TextBox single ariaLabel="Push title" value={content.push.title} onChange={(v) => set('push', { title: v })} />
                </Field>
                <TextBox ariaLabel="Push message" rows={2} value={content.push.body} onChange={(v) => set('push', { body: v })} fillIns={fillIns} placeholder="Message" />
              </>
            )}
            {key === 'sms' && <TextBox ariaLabel="SMS message" sms rows={3} value={content.sms.body} onChange={(v) => set('sms', { body: v })} fillIns={fillIns} placeholder="Sabi Ride: …" />}
          </div>
        ))}

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', margin: '6px 0 18px' }}>
          <Segmented label="When" value={when} onChange={setWhen} options={[{ key: 'now', label: 'Send now' }, { key: 'later', label: 'Pick a time' }]} />
          {(when === 'later' || repeat !== 'none') && (
            <input type="datetime-local" aria-label="Send time" value={sendAt} onChange={(e) => setSendAt(e.target.value)} style={{ ...inputStyle, width: 220, height: 38 }} />
          )}
          <select aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)} style={{ ...inputStyle, width: 150, height: 38, cursor: 'pointer' }}>
            <option value="none">Once</option>
            <option value="daily">Every day</option>
            <option value="weekly">Every week</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button tone="light" onClick={test} disabled={busy || !channels.length}>
            Send a test to me
          </Button>
          <Button tone={needsApproval ? 'dark' : 'green'} onClick={submit} disabled={busy || !channels.length || !reach?.total}>
            {busy ? 'Working…' : action}
          </Button>
        </div>
      </section>

      <aside className="msg-sticky" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section className="card" style={{ padding: 20 }}>
          <h3 className="card-title" style={{ fontSize: 17, marginBottom: 10 }}>Who it reaches</h3>
          {reachError ? (
            <div style={{ color: '#B42318', fontSize: 14 }}>{reachError}</div>
          ) : !reach ? (
            <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>{who === 'selected' ? 'Search and pick people above.' : 'Counting…'}</div>
          ) : (
            <>
              <div style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.1 }}>{reach.total.toLocaleString()}</div>
              <div style={{ color: 'var(--color-text-secondary)', fontSize: 14, marginBottom: 12 }}>{reach.label}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(['push', 'sms', 'email'] as Channel[]).map((c) => (
                  <div key={c} style={{ background: 'var(--color-surface-2)', borderRadius: 12, padding: '8px 10px', opacity: channels.includes(c) ? 1 : 0.45 }}>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{c === 'push' ? 'Have the app' : c === 'sms' ? 'Have a phone' : 'Have an email'}</div>
                    <div style={{ fontWeight: 600 }}>{reach[c].toLocaleString()}</div>
                  </div>
                ))}
              </div>
              {channels.includes('sms') && reach.sms > 0 && (
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
                  About {(reach.sms * smsParts(content.sms.body || ' ')).toLocaleString()} texts will be billed by Sendchamp.
                </div>
              )}
              {needsApproval && (
                <div style={{ marginTop: 12 }}>
                  <Notice tone="grey">
                    More than {summary?.approval_threshold ?? 20} people, so someone else with approval rights must release it before it goes out.
                  </Notice>
                </div>
              )}
            </>
          )}
        </section>

        <section className="card" style={{ padding: 20 }}>
          <h3 className="card-title" style={{ fontSize: 17 }}>Preview</h3>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Fill-ins shown with example values.</div>
          {!ordered.length && <div style={{ color: 'var(--color-text-muted)', fontSize: 14, marginTop: 12 }}>Choose how to send it.</div>}
          {channels.includes('push') && (
            <>
              <PreviewLabel>Push notification</PreviewLabel>
              <PushPreview title={content.push.title} body={content.push.body} />
            </>
          )}
          {channels.includes('sms') && (
            <>
              <PreviewLabel>SMS</PreviewLabel>
              <SmsPreview body={content.sms.body} />
            </>
          )}
          {channels.includes('email') && (
            <>
              <PreviewLabel>Email</PreviewLabel>
              <EmailPreview subject={content.email.subject} body={content.email.body} />
            </>
          )}
        </section>
      </aside>
    </div>
  );
}
