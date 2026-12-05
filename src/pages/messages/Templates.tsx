import { useState } from 'react';
import { errorMessage } from '../../api/access';
import { CHANNELS, deleteTemplate, saveTemplate, type Channel, type Template } from '../../api/messaging';
import { Button, Field, Modal } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { CHANNEL_LABEL, EmailPreview, PushPreview, SmsPreview, TextBox } from './shared';

export default function Templates({
  templates,
  fillIns,
  canEdit,
  editing,
  setEditing,
  onChanged,
  onUse,
}: {
  templates: Template[] | null;
  fillIns: string[];
  canEdit: boolean;
  editing: Template | 'new' | null;
  setEditing: (t: Template | 'new' | null) => void;
  onChanged: () => void;
  onUse: (t: Template) => void;
}) {
  if (!templates) return <div className="card skeleton" style={{ height: 260 }} />;

  const remove = async (t: Template) => {
    if (!window.confirm(`Delete the template "${t.name}"? Messages already sent are not affected.`)) return;
    try {
      await deleteTemplate(t.id);
      toast.success('Template deleted');
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      {!templates.length && (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
          No templates yet. Save wording you use often, then pick it when writing a message.
        </div>
      )}
      {CHANNELS.map(({ key, label }) => {
        const group = templates.filter((t) => t.channel === key);
        if (!group.length) return null;
        return (
          <div key={key} style={{ marginBottom: 18 }}>
            <h3 style={{ fontSize: 15, fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 8px 4px' }}>{label}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
              {group.map((t) => (
                <section key={t.id} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{t.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {t.created_by ? `${t.created_by} · ` : ''}
                      {formatDateTime(t.updated_at)}
                    </div>
                  </div>
                  {t.channel === 'push' && <PushPreview title={t.subject} body={t.body} />}
                  {t.channel === 'sms' && <SmsPreview body={t.body} />}
                  {t.channel === 'email' && <EmailPreview subject={t.subject} body={t.body} />}
                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
                    <Button small tone="green" onClick={() => onUse(t)}>
                      Use in a message
                    </Button>
                    {canEdit && (
                      <>
                        <Button small tone="light" onClick={() => setEditing(t)}>
                          Edit
                        </Button>
                        <Button small tone="danger" onClick={() => remove(t)}>
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </div>
        );
      })}
      {editing && (
        <TemplateEditor
          template={editing === 'new' ? null : editing}
          fillIns={fillIns}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}

function TemplateEditor({ template, fillIns, onClose, onSaved }: { template: Template | null; fillIns: string[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(template?.name ?? '');
  const [channel, setChannel] = useState<Channel>(template?.channel ?? 'push');
  const [subject, setSubject] = useState(template?.subject ?? '');
  const [body, setBody] = useState(template?.body ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await saveTemplate({ id: template?.id, name, channel, subject: channel === 'sms' ? '' : subject, body });
      toast.success(template ? 'Template saved' : 'Template created');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={template ? 'Edit template' : 'New template'} onClose={onClose} width={620}>
      <Field label="Name">
        <TextBox single ariaLabel="Template name" value={name} onChange={setName} placeholder="e.g. Go online - rush hour" />
      </Field>
      <Field label="For">
        <div style={{ display: 'flex', gap: 8 }}>
          {CHANNELS.map((c) => (
            <Button key={c.key} small tone={channel === c.key ? 'dark' : 'light'} onClick={() => setChannel(c.key)}>
              {c.label}
            </Button>
          ))}
        </div>
      </Field>
      {channel !== 'sms' && (
        <Field label={channel === 'email' ? 'Subject' : 'Title'}>
          <TextBox single ariaLabel={channel === 'email' ? 'Subject' : 'Title'} value={subject} onChange={setSubject} />
        </Field>
      )}
      <Field label="Message">
        <TextBox ariaLabel="Message" rows={channel === 'email' ? 7 : 3} value={body} onChange={setBody} fillIns={fillIns} sms={channel === 'sms'} />
      </Field>
      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '4px 0 6px' }}>Preview ({CHANNEL_LABEL[channel]})</div>
      {channel === 'push' && <PushPreview title={subject} body={body} />}
      {channel === 'sms' && <SmsPreview body={body} />}
      {channel === 'email' && <EmailPreview subject={subject} body={body} />}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
        <Button tone="light" onClick={onClose}>
          Cancel
        </Button>
        <Button tone="green" onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save template'}
        </Button>
      </div>
    </Modal>
  );
}
