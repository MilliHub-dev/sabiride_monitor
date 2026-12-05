import { useEffect, useState } from 'react';
import { errorMessage } from '../../api/access';
import { getAlertDeliveries, getAlerts, getUnanswered, saveAlert, type AlertRule, type Content, type Delivery, type Unanswered } from '../../api/messaging';
import { Button, Chip, Field, inputStyle } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { CHANNEL_LABEL, Notice, TextBox } from './shared';

const RULE_NAMES: Record<string, string> = {
  ride_request_drivers: 'Driver alert',
  ride_unanswered_ops: 'Ops email',
  ride_unanswered_passenger: 'Passenger apology',
  daily_ops_summary: 'Daily summary',
};

function Toggle({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      style={{ width: 46, height: 26, borderRadius: 999, border: 'none', padding: 3, cursor: disabled ? 'not-allowed' : 'pointer', background: on ? 'var(--color-primary)' : '#D0D5DD', opacity: disabled ? 0.6 : 1, flexShrink: 0 }}
    >
      <span style={{ display: 'block', width: 20, height: 20, borderRadius: '50%', background: '#fff', transform: on ? 'translateX(20px)' : 'none', transition: 'transform .15s' }} />
    </button>
  );
}

function NumberField({ label, hint, value, onChange, disabled, width = 110 }: { label: string; hint?: string; value: number; onChange: (n: number) => void; disabled?: boolean; width?: number }) {
  return (
    <Field label={label} hint={hint}>
      <input type="number" value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} style={{ ...inputStyle, width, height: 38 }} />
    </Field>
  );
}

function RuleCard({ rule, canEdit, onSaved }: { rule: AlertRule; canEdit: boolean; onSaved: (r: AlertRule) => void }) {
  const [settings, setSettings] = useState(rule.settings);
  const [content, setContent] = useState<Content>(rule.content);
  const [emails, setEmails] = useState((rule.settings.emails ?? []).join(', '));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setSettings(rule.settings);
    setContent(rule.content);
    setEmails((rule.settings.emails ?? []).join(', '));
  }, [rule]);

  const s = (patch: Partial<AlertRule['settings']>) => setSettings((cur) => ({ ...cur, ...patch }));
  const usesEmails = 'emails' in rule.settings;
  const dirty =
    JSON.stringify(settings) !== JSON.stringify(rule.settings) ||
    JSON.stringify(content) !== JSON.stringify(rule.content) ||
    (usesEmails && emails !== (rule.settings.emails ?? []).join(', '));

  const save = async (body: Parameters<typeof saveAlert>[1], done: string) => {
    setBusy(true);
    try {
      onSaved(await saveAlert(rule.key, body));
      toast.success(done);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const saveAll = () => {
    const finalSettings = usesEmails ? { ...settings, emails: emails.split(/[\s,;]+/).filter(Boolean) } : settings;
    save({ settings: finalSettings, ...(Object.keys(rule.content).length ? { content } : {}) }, 'Alert saved');
  };

  const last7 = Object.entries(rule.last_7_days);
  const off = !canEdit;

  return (
    <section className="card" style={{ padding: 20, opacity: rule.enabled ? 1 : 0.75 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <h3 className="card-title" style={{ fontSize: 17 }}>{rule.label}</h3>
            {rule.enabled ? <Chip tone="green">On</Chip> : <Chip>Off</Chip>}
          </div>
          <p style={{ margin: '4px 0 0', color: 'var(--color-text-secondary)', fontSize: 14 }}>{rule.description}</p>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 6 }}>
            Last 7 days: {last7.length ? last7.map(([c, n]) => `${(n ?? 0).toLocaleString()} ${CHANNEL_LABEL[c as keyof typeof CHANNEL_LABEL]}`).join(' · ') : 'nothing sent'}
            {rule.updated_by && ` · changed by ${rule.updated_by} ${formatDateTime(rule.updated_at)}`}
          </div>
        </div>
        <Toggle label={`Switch ${rule.label} ${rule.enabled ? 'off' : 'on'}`} on={rule.enabled} disabled={off || busy} onChange={(v) => save({ enabled: v }, v ? 'Alert switched on' : 'Alert switched off')} />
      </div>

      <div style={{ borderTop: '1px solid var(--color-border)', marginTop: 16, paddingTop: 16 }}>
        {rule.key === 'ride_request_drivers' && (
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <NumberField label="Wait before alerting (seconds)" value={settings.delay_seconds ?? 10} onChange={(n) => s({ delay_seconds: n })} disabled={off} />
            <NumberField label="Max one alert per driver every (minutes)" value={settings.cooldown_minutes ?? 20} onChange={(n) => s({ cooldown_minutes: n })} disabled={off} />
            <NumberField label="Most drivers per request" value={settings.max_drivers ?? 300} onChange={(n) => s({ max_drivers: n })} disabled={off} />
            <Field label="Send by">
              <div style={{ display: 'flex', gap: 10, height: 38, alignItems: 'center' }}>
                {(['sms', 'push'] as const).map((c) => (
                  <label key={c} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                    <input
                      type="checkbox"
                      disabled={off}
                      checked={settings.channels?.includes(c) ?? false}
                      onChange={() => s({ channels: settings.channels?.includes(c) ? settings.channels.filter((x) => x !== c) : [...(settings.channels ?? []), c] })}
                    />
                    {CHANNEL_LABEL[c]}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="Who">
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14, height: 38 }}>
                <input type="checkbox" disabled={off} checked={settings.include_offline ?? true} onChange={(e) => s({ include_offline: e.target.checked })} />
                Include offline drivers
              </label>
            </Field>
          </div>
        )}

        {usesEmails && (
          <Field label="Send to (emails, separated by commas)" hint={!emails.trim() ? `Left empty, it goes to everyone on the team who can see the live map: ${(rule.resolved_emails ?? []).join(', ') || 'nobody yet'}` : undefined}>
            <input value={emails} disabled={off} onChange={(e) => setEmails(e.target.value)} placeholder="ops@yourcompany.com" style={inputStyle} />
          </Field>
        )}
        {rule.key === 'daily_ops_summary' && (
          <Field label="Send at (Lagos time)">
            <select disabled={off} value={settings.hour ?? 8} onChange={(e) => s({ hour: Number(e.target.value) })} style={{ ...inputStyle, width: 140, height: 38 }}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </Field>
        )}

        {content.sms && (
          <Field label="Text message">
            <TextBox ariaLabel="Alert SMS" sms value={content.sms.body} onChange={(v) => setContent((c) => ({ ...c, sms: { body: v } }))} fillIns={off ? [] : rule.fill_ins} />
          </Field>
        )}
        {content.push && (
          <>
            <Field label="Push title">
              <TextBox single ariaLabel="Alert push title" value={content.push.title} onChange={(v) => setContent((c) => ({ ...c, push: { ...c.push!, title: v } }))} />
            </Field>
            <Field label="Push message">
              <TextBox ariaLabel="Alert push message" rows={2} value={content.push.body} onChange={(v) => setContent((c) => ({ ...c, push: { ...c.push!, body: v } }))} fillIns={off ? [] : rule.fill_ins} />
            </Field>
          </>
        )}
        {content.email && (
          <>
            <Field label="Email subject">
              <TextBox single ariaLabel="Alert email subject" value={content.email.subject} onChange={(v) => setContent((c) => ({ ...c, email: { ...c.email!, subject: v } }))} />
            </Field>
            <Field label="Email message">
              <TextBox ariaLabel="Alert email message" rows={6} value={content.email.body} onChange={(v) => setContent((c) => ({ ...c, email: { ...c.email!, body: v } }))} fillIns={off ? [] : rule.fill_ins} />
            </Field>
          </>
        )}

        {canEdit && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            {Object.keys(rule.content).length > 0 && (
              <Button small tone="light" disabled={busy} onClick={() => window.confirm('Put the original wording back?') && save({ reset_content: true }, 'Wording reset')}>
                Reset wording
              </Button>
            )}
            <Button small tone="green" disabled={busy || !dirty} onClick={saveAll}>
              Save changes
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Alerts({ smsReady, driversWithoutState }: { smsReady: boolean; driversWithoutState: number | null }) {
  const [data, setData] = useState<{ rules: AlertRule[]; can_edit: boolean } | null>(null);
  const [unanswered, setUnanswered] = useState<Unanswered[] | null>(null);
  const [log, setLog] = useState<Delivery[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAlerts().then(setData).catch((err) => setError(errorMessage(err, 'Could not load alerts.')));
    getUnanswered().then(setUnanswered).catch(() => setUnanswered([]));
    getAlertDeliveries().then(setLog).catch(() => setLog([]));
  }, []);

  if (error) return <div className="card" style={{ padding: 16, color: '#B42318' }}>{error}</div>;
  if (!data) return <div className="card skeleton" style={{ height: 320 }} />;

  const th: React.CSSProperties = { textAlign: 'left', fontWeight: 500, padding: '6px 10px', fontSize: 13, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' };
  const td: React.CSSProperties = { padding: '9px 10px', fontSize: 14, borderTop: '1px solid var(--color-border)' };

  return (
    <>
      {!smsReady && <Notice>SMS is not set up yet, so driver texts will fail. Add SENDCHAMP_API_KEY to the backend settings and restart it.</Notice>}
      {!!driversWithoutState && (
        <Notice tone="grey">
          {driversWithoutState.toLocaleString()} drivers have no recognisable state on their profile, so ride-request alerts cannot reach them.
        </Notice>
      )}
      {!data.can_edit && <Notice tone="grey">You can see the alerts. Changing them needs the “Approve messages and alerts” permission.</Notice>}

      <div style={{ display: 'grid', gap: 14, marginBottom: 14 }}>
        {data.rules.map((r) => (
          <RuleCard key={r.key} rule={r} canEdit={data.can_edit} onSaved={(saved) => setData((d) => d && { ...d, rules: d.rules.map((x) => (x.key === saved.key ? saved : x)) })} />
        ))}
      </div>

      <div className="ov-row ov-row-3">
        <section className="card" style={{ padding: 18, overflowX: 'auto' }}>
          <h3 className="card-title" style={{ fontSize: 17, marginBottom: 8 }}>Ride requests nobody took</h3>
          {!unanswered ? (
            <div className="skeleton" style={{ height: 140, borderRadius: 12 }} />
          ) : !unanswered.length ? (
            <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>None so far.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>Passenger</th>
                  <th style={th}>Pickup</th>
                  <th style={th}>State</th>
                  <th style={th}>When</th>
                </tr>
              </thead>
              <tbody>
                {unanswered.map((u) => (
                  <tr key={u.id}>
                    <td style={td}>
                      {u.passenger}
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{u.phone}</div>
                    </td>
                    <td style={td}>
                      {u.pickup}
                      {u.destination && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>to {u.destination}</div>}
                    </td>
                    <td style={td}>{u.state || '-'}</td>
                    <td style={{ ...td, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)' }}>{formatDateTime(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card" style={{ padding: 18, overflowX: 'auto' }}>
          <h3 className="card-title" style={{ fontSize: 17, marginBottom: 8 }}>Latest alert messages</h3>
          {!log ? (
            <div className="skeleton" style={{ height: 140, borderRadius: 12 }} />
          ) : !log.length ? (
            <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No alerts sent yet.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={th}>To</th>
                  <th style={th}>Alert</th>
                  <th style={th}>Result</th>
                  <th style={th}>When</th>
                </tr>
              </thead>
              <tbody>
                {log.map((d) => (
                  <tr key={d.id}>
                    <td style={td}>
                      {d.name ?? d.to}
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{CHANNEL_LABEL[d.channel]}</div>
                    </td>
                    <td style={td}>{RULE_NAMES[d.alert_key] ?? d.alert_key}</td>
                    <td style={td}>
                      {d.status === 'sent' ? <Chip tone="green">Sent</Chip> : <Chip tone="red">Failed</Chip>}
                      {d.error && <div style={{ fontSize: 12, color: '#B42318' }}>{d.error}</div>}
                    </td>
                    <td style={{ ...td, whiteSpace: 'nowrap', color: 'var(--color-text-secondary)' }}>{formatDateTime(d.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
