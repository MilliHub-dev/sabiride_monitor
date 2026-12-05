import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../../api/access';
import { getMessage, getMessages, messageAction, type Message } from '../../api/messaging';
import { Button, Chip, Modal, Tabs } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { CHANNEL_LABEL, ChannelChips, EmailPreview, PreviewLabel, PushPreview, SmsPreview, StatsLine, StatusChip } from './shared';

type Filter = 'active' | 'sent' | 'all';
const REPEAT = { none: '', daily: 'Every day', weekly: 'Every week' };

const whenText = (m: Message) => {
  if (m.status === 'pending_approval') return m.send_at ? `Planned ${formatDateTime(m.send_at)}` : 'As soon as approved';
  if (m.status === 'scheduled' && m.next_run_at) return `Next: ${formatDateTime(m.next_run_at)}`;
  if (m.last_sent_at) return formatDateTime(m.last_sent_at);
  return formatDateTime(m.created_at);
};

export default function Outbox({ refreshKey, onChanged }: { refreshKey: number; onChanged: () => void }) {
  const [filter, setFilter] = useState<Filter>('active');
  const [list, setList] = useState<Message[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await getMessages(filter === 'all' ? undefined : filter));
      setError(null);
    } catch (err) {
      setError(errorMessage(err, 'Could not load messages.'));
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const th: React.CSSProperties = { textAlign: 'left', fontWeight: 500, padding: '6px 14px', fontSize: 14, whiteSpace: 'nowrap' };

  return (
    <>
      <div>
      <Tabs<Filter>
        value={filter}
        onChange={setFilter}
        tabs={[
          { key: 'active', label: 'Waiting & scheduled' },
          { key: 'sent', label: 'Sent' },
          { key: 'all', label: 'Everything' },
        ]}
      />
      </div>
      {error && <div className="card" style={{ padding: 16, marginBottom: 14, color: '#B42318' }}>{error}</div>}
      {!list ? (
        <div className="card skeleton" style={{ height: 260 }} />
      ) : !list.length ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
          {filter === 'active' ? 'Nothing waiting or scheduled.' : 'No messages yet.'}
        </div>
      ) : (
        <section className="card" style={{ padding: 18, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 6px', fontSize: 14 }}>
            <thead>
              <tr>
                <th style={th}>Message</th>
                <th style={th}>Channels</th>
                <th style={th}>Status</th>
                <th style={th}>When</th>
                <th style={{ ...th, textAlign: 'right' }}>People</th>
                <th style={th}>Results</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m, i) => {
                const bg = i % 2 === 0 ? 'var(--color-surface-2)' : 'transparent';
                const td: React.CSSProperties = { padding: '12px 14px', background: bg, verticalAlign: 'middle' };
                return (
                  <tr key={m.id} onClick={() => setOpen(m.id)} style={{ cursor: 'pointer' }} title="Open">
                    <td style={{ ...td, borderRadius: '14px 0 0 14px' }}>
                      <div style={{ fontWeight: 500 }}>{m.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{m.audience_label}</div>
                    </td>
                    <td style={td}>
                      <ChannelChips channels={m.channels} />
                    </td>
                    <td style={td}>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <StatusChip status={m.status} />
                        {m.repeat !== 'none' && <Chip>{REPEAT[m.repeat]}</Chip>}
                      </div>
                    </td>
                    <td style={{ ...td, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{whenText(m)}</td>
                    <td style={{ ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{m.recipient_count.toLocaleString()}</td>
                    <td style={{ ...td, borderRadius: '0 14px 14px 0' }}>
                      {m.can_approve ? <Chip tone="amber">Needs your approval</Chip> : <StatsLine stats={m.stats} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      {open && (
        <MessageDetail
          id={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            load();
            onChanged();
          }}
        />
      )}
    </>
  );
}

function MessageDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [m, setM] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [onlyFailed, setOnlyFailed] = useState(false);

  useEffect(() => {
    getMessage(id).then(setM).catch((err) => toast.error(errorMessage(err)));
  }, [id]);

  const act = async (action: 'approve' | 'reject' | 'cancel') => {
    let note = '';
    if (action === 'reject') {
      const why = window.prompt('Why are you rejecting it? The writer will see this.');
      if (why === null) return;
      note = why;
    }
    if (action === 'approve' && !window.confirm(`Release this message to ${m!.recipient_count.toLocaleString()} people?`)) return;
    if (action === 'cancel' && !window.confirm('Cancel this message? It will not be sent.')) return;
    setBusy(true);
    try {
      const updated = await messageAction(id, action, note);
      setM({ ...updated, deliveries: m?.deliveries });
      toast.success(action === 'approve' ? 'Approved. It is on its way.' : action === 'reject' ? 'Rejected.' : 'Cancelled.');
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const row = (label: string, value: React.ReactNode) => (
    <div style={{ display: 'flex', gap: 10, fontSize: 14, padding: '5px 0' }}>
      <span style={{ width: 130, color: 'var(--color-text-muted)', flexShrink: 0 }}>{label}</span>
      <span style={{ minWidth: 0 }}>{value}</span>
    </div>
  );

  const deliveries = (m?.deliveries ?? []).filter((d) => !onlyFailed || d.status === 'failed');

  return (
    <Modal title={m?.title ?? 'Message'} onClose={onClose} width={720}>
      {!m ? (
        <div className="skeleton" style={{ height: 240, borderRadius: 14 }} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
            <StatusChip status={m.status} />
            <ChannelChips channels={m.channels} />
            {m.repeat !== 'none' && <Chip>{REPEAT[m.repeat]}</Chip>}
          </div>
          {row('Goes to', `${m.audience_label} · ${m.recipient_count.toLocaleString()} people`)}
          {row('Written by', `${m.created_by ?? 'Unknown'} · ${formatDateTime(m.created_at)}`)}
          {m.approved_by && row(m.status === 'rejected' ? 'Rejected by' : 'Approved by', `${m.approved_by} · ${formatDateTime(m.approved_at)}`)}
          {m.decision_note && row('Note', m.decision_note)}
          {m.next_run_at && row(m.status === 'pending_approval' ? 'Planned for' : 'Next send', formatDateTime(m.next_run_at))}
          {m.run_count > 0 && row('Times sent', `${m.run_count} · last ${formatDateTime(m.last_sent_at)}`)}
          {m.run_count > 0 && row('Results', <StatsLine stats={m.stats} />)}
          {m.last_error && row('Problem', <span style={{ color: '#B42318' }}>{m.last_error}</span>)}

          {m.content.push && (
            <>
              <PreviewLabel>Push notification</PreviewLabel>
              <PushPreview title={m.content.push.title} body={m.content.push.body} />
            </>
          )}
          {m.content.sms && (
            <>
              <PreviewLabel>SMS</PreviewLabel>
              <SmsPreview body={m.content.sms.body} />
            </>
          )}
          {m.content.email && (
            <>
              <PreviewLabel>Email</PreviewLabel>
              <EmailPreview subject={m.content.email.subject} body={m.content.email.body} />
            </>
          )}

          {(m.deliveries?.length ?? 0) > 0 && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '18px 0 6px' }}>
                <strong>Who it went to</strong>
                <label style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}>
                  <input type="checkbox" checked={onlyFailed} onChange={(e) => setOnlyFailed(e.target.checked)} /> Only failures
                </label>
              </div>
              <div style={{ maxHeight: 240, overflow: 'auto', border: '1px solid var(--color-border)', borderRadius: 12 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <tbody>
                    {deliveries.map((d) => (
                      <tr key={d.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                        <td style={{ padding: '7px 10px' }}>{d.name ?? d.to}</td>
                        <td style={{ padding: '7px 10px', color: 'var(--color-text-secondary)' }}>{CHANNEL_LABEL[d.channel]}</td>
                        <td style={{ padding: '7px 10px' }}>{d.status === 'sent' ? <Chip tone="green">Sent</Chip> : <Chip tone="red">Failed</Chip>}</td>
                        <td style={{ padding: '7px 10px', color: '#B42318' }}>{d.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>Shows up to the latest 300.</div>
            </>
          )}

          {(m.can_approve || m.can_cancel || m.status === 'pending_approval') && (
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap', alignItems: 'center' }}>
              {m.status === 'pending_approval' && !m.can_approve && (
                <span style={{ fontSize: 13, color: 'var(--color-text-muted)', marginRight: 'auto' }}>
                  {m.is_mine ? 'Waiting for someone else to approve it.' : 'Your role cannot approve messages.'}
                </span>
              )}
              {m.can_cancel && (
                <Button tone="danger" onClick={() => act('cancel')} disabled={busy}>
                  Cancel message
                </Button>
              )}
              {m.can_approve && (
                <>
                  <Button tone="light" onClick={() => act('reject')} disabled={busy}>
                    Reject
                  </Button>
                  <Button tone="green" onClick={() => act('approve')} disabled={busy}>
                    Approve and send
                  </Button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
