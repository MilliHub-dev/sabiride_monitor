import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addMember,
  deleteRole,
  errorMessage,
  getAccessLog,
  getCatalog,
  getRoles,
  getTeam,
  saveRole,
  updateMember,
  type AccessLogEntry,
  type CatalogGroup,
  type Member,
  type Role,
} from '../api/access';
import { HeaderActions } from '../components/layout/HeaderSlot';
import Icon, { type IconName } from '../components/ui/Icon';
import { Button, Chip, Field, Modal, inputStyle } from '../components/ui/Kit';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';

type Tab = 'team' | 'roles' | 'activity';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Roles() {
  const me = useAuthStore((s) => s.admin);
  const [tab, setTab] = useState<Tab>('team');
  const [team, setTeam] = useState<Member[] | null>(null);
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [catalog, setCatalog] = useState<CatalogGroup[]>([]);
  const [log, setLog] = useState<AccessLogEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Role | 'new' | null>(null);

  const reload = useCallback(async () => {
    try {
      const [t, r, c, l] = await Promise.all([getTeam(), getRoles(), getCatalog(), getAccessLog()]);
      setTeam(t);
      setRoles(r);
      setCatalog(c);
      setLog(l);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, 'Could not load the team. Check the connection and try again.'));
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Roles this admin may hand out: not above their own level, and Owner only for superusers.
  const assignable = useMemo(() => (roles ?? []).filter((r) => r.can_manage && (!r.is_owner || me?.isSuperuser)), [roles, me]);

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'team', label: 'Team', count: team?.filter((m) => m.active).length },
    { key: 'roles', label: 'Roles', count: roles?.length },
    { key: 'activity', label: 'Activity' },
  ];

  return (
    <div style={{ padding: '0 18px 24px' }}>
      <HeaderActions>
        {tab === 'roles' ? (
          <button className="pill-btn dark" onClick={() => setEditing('new')}>
            <span className="pill-icon">+</span>
            New role
          </button>
        ) : (
          <button className="pill-btn dark" onClick={() => setAdding(true)} disabled={!assignable.length}>
            <span className="pill-icon">+</span>
            Add team member
          </button>
        )}
      </HeaderActions>

      {/* Tabs */}
      <div role="tablist" style={{ display: 'inline-flex', gap: 4, padding: 4, borderRadius: 999, background: 'var(--color-surface)', border: '1px solid var(--color-border)', marginBottom: 16 }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            style={{
              border: 'none',
              borderRadius: 999,
              padding: '9px 18px',
              font: 'inherit',
              fontSize: 14,
              cursor: 'pointer',
              background: tab === t.key ? 'var(--color-primary)' : 'transparent',
              color: tab === t.key ? '#fff' : 'var(--color-text-secondary)',
            }}
          >
            {t.label}
            {t.count !== undefined && <span style={{ marginLeft: 6, opacity: 0.75 }}>{t.count}</span>}
          </button>
        ))}
      </div>

      {loadError && (
        <div className="card" style={{ padding: 16, marginBottom: 16, borderColor: '#F8C9C9', background: '#FFF7F7', color: '#B42318' }}>
          {loadError}
        </div>
      )}

      {tab === 'team' && <TeamTab team={team} assignable={assignable} onChanged={reload} />}
      {tab === 'roles' && <RolesTab roles={roles} catalog={catalog} onEdit={setEditing} onChanged={reload} />}
      {tab === 'activity' && <ActivityTab log={log} />}

      {adding && <AddMemberModal roles={assignable} onClose={() => setAdding(false)} onAdded={reload} />}
      {editing && (
        <RoleEditor
          role={editing === 'new' ? null : editing}
          catalog={catalog}
          myPermissions={me?.isSuperuser ? null : new Set(me?.permissions ?? [])}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------------

function TeamTab({ team, assignable, onChanged }: { team: Member[] | null; assignable: Role[]; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);

  const change = async (m: Member, body: { role_id?: string; active?: boolean }, done: string) => {
    setBusy(m.id);
    try {
      await updateMember(m.id, body);
      toast.success(done);
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  if (!team) return <div className="card skeleton" style={{ height: 260 }} />;

  const th: React.CSSProperties = { textAlign: 'left', fontWeight: 500, padding: '6px 14px', fontSize: 14, whiteSpace: 'nowrap' };

  return (
    <section className="card" style={{ padding: 18, overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 6px', fontSize: 14 }}>
        <thead>
          <tr>
            <th style={th}>Person</th>
            <th style={th}>Role</th>
            <th style={th}>Access</th>
            <th style={th}>Added</th>
            <th style={th}>Last sign-in</th>
            <th style={th} />
          </tr>
        </thead>
        <tbody>
          {team.map((m, i) => {
            const bg = i % 2 === 0 ? 'var(--color-surface-2)' : 'transparent';
            const td: React.CSSProperties = { padding: '12px 14px', background: bg, verticalAlign: 'middle' };
            // A member's current role may be one this admin cannot give out; keep it in the list so the select shows it.
            const options = m.role && !assignable.some((r) => r.id === m.role!.id) ? [{ id: m.role.id, name: m.role.name }, ...assignable] : assignable;
            const locked = !m.can_manage;
            const why = m.is_you ? 'You cannot change your own access.' : m.is_superuser ? 'Only superusers can change a superuser.' : m.role?.is_owner ? 'Only superusers can change an Owner.' : 'This person’s role is above your own.';
            return (
              <tr key={m.id} style={{ opacity: m.active ? 1 : 0.6 }}>
                <td style={{ ...td, borderRadius: '14px 0 0 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ width: 38, height: 38, borderRadius: '50%', background: m.active ? 'var(--color-primary-light)' : '#E5E7EB', color: m.active ? 'var(--color-primary-dark)' : '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 13, flexShrink: 0 }}>
                      {initials(m.name)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 500 }}>{m.name}</span>
                        {m.is_you && <Chip tone="green">You</Chip>}
                        {m.is_superuser && <Chip tone="dark">Superuser</Chip>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{m.email}</div>
                    </div>
                  </div>
                </td>
                <td style={td}>
                  {locked ? (
                    <span title={why}>{m.role?.name ?? 'No role'}</span>
                  ) : (
                    <select
                      aria-label={`Role for ${m.name}`}
                      value={m.role?.id ?? ''}
                      disabled={busy === m.id}
                      onChange={(e) => change(m, { role_id: e.target.value }, `${m.name} is now ${options.find((r) => r.id === e.target.value)?.name}`)}
                      style={{ ...inputStyle, height: 36, width: 170, background: '#fff', cursor: 'pointer' }}
                    >
                      {!m.role && <option value="">No role</option>}
                      {options.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td style={td}>{m.active ? <Chip tone="green">On</Chip> : <Chip tone="red">Switched off</Chip>}</td>
                <td style={{ ...td, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                  {formatDateTime(m.added_at)}
                  {m.added_by && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>by {m.added_by}</div>}
                </td>
                <td style={{ ...td, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{m.last_login ? formatDateTime(m.last_login) : 'Never'}</td>
                <td style={{ ...td, borderRadius: '0 14px 14px 0', textAlign: 'right' }}>
                  {!locked && (
                    <Button
                      small
                      tone={m.active ? 'danger' : 'light'}
                      disabled={busy === m.id || (!m.active && !m.role)}
                      onClick={() => {
                        if (m.active && !window.confirm(`Switch off ${m.name}'s access? They will be signed out of the panel straight away.`)) return;
                        change(m, { active: !m.active }, m.active ? `Switched off access for ${m.name}` : `Switched on access for ${m.name}`);
                      }}
                    >
                      {m.active ? 'Switch off' : 'Switch on'}
                    </Button>
                  )}
                  {locked && <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }} title={why}>Locked</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function AddMemberModal({ roles, onClose, onAdded }: { roles: Role[]; onClose: () => void; onAdded: () => void }) {
  const [form, setForm] = useState({ email: '', first_name: '', last_name: '', role_id: roles.find((r) => !r.is_owner)?.id ?? roles[0]?.id ?? '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Member | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const m = await addMember(form);
      setResult(m);
      onAdded();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (result) {
    return (
      <Modal title="Team member added" onClose={onClose}>
        {result.temporary_password ? (
          <>
            <p style={{ marginTop: 0, lineHeight: 1.6 }}>
              A new account was created for <strong>{result.name}</strong> as <strong>{result.role?.name}</strong>. Give them this temporary password privately, for example by phone, not in a group chat:
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 14, borderRadius: 14, background: 'var(--color-surface-2)', marginBottom: 12 }}>
              <code style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 18, flex: 1, letterSpacing: '0.04em' }}>{result.temporary_password}</code>
              <Button
                small
                tone="light"
                onClick={() => navigator.clipboard?.writeText(result.temporary_password!).then(() => toast.success('Password copied'))}
              >
                Copy
              </Button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
              This password is shown only once and cannot be looked up later. They sign in to this panel with <strong>{result.email}</strong>.
            </p>
          </>
        ) : (
          <p style={{ marginTop: 0, lineHeight: 1.6 }}>
            <strong>{result.name}</strong> already had a Sabi account, so it is now a staff account with the <strong>{result.role?.name}</strong> role. They sign in to this panel with their usual email and password.
          </p>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <Button onClick={onClose}>Done</Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add team member" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Email" hint="If this email already has a Sabi account, that account becomes a staff account. Otherwise a new account is created with a temporary password.">
          <input type="email" required autoFocus value={form.email} onChange={set('email')} style={inputStyle} placeholder="name@example.com" />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="First name">
            <input value={form.first_name} onChange={set('first_name')} style={inputStyle} />
          </Field>
          <Field label="Last name">
            <input value={form.last_name} onChange={set('last_name')} style={inputStyle} />
          </Field>
        </div>
        <p style={{ margin: '-6px 0 14px', fontSize: 12, color: 'var(--color-text-muted)' }}>Names are only needed for a new account.</p>
        <Field label="Role">
          <select value={form.role_id} onChange={set('role_id')} style={{ ...inputStyle, cursor: 'pointer' }}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        {error && <p style={{ color: '#B42318', fontSize: 14, margin: '0 0 12px' }}>{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button tone="light" onClick={onClose}>
            Cancel
          </Button>
          <Button tone="green" disabled={saving}>
            {saving ? 'Adding…' : 'Add to team'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

function RolesTab({ roles, catalog, onEdit, onChanged }: { roles: Role[] | null; catalog: CatalogGroup[]; onEdit: (r: Role) => void; onChanged: () => void }) {
  const labelFor = useMemo(() => Object.fromEntries(catalog.flatMap((g) => g.permissions.map((p) => [p.key, p.label]))), [catalog]);

  const remove = async (r: Role) => {
    if (!window.confirm(`Delete the ${r.name} role?`)) return;
    try {
      await deleteRole(r.id);
      toast.success(`Deleted ${r.name}`);
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (!roles) return <div className="card skeleton" style={{ height: 260 }} />;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
      {roles.map((r) => (
        <section key={r.id} className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 40, height: 40, borderRadius: '50%', background: r.is_owner ? '#111' : 'var(--color-primary-light)', color: r.is_owner ? '#fff' : 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="roles" size={19} />
              </span>
              <div>
                <h3 className="card-title" style={{ fontSize: 17 }}>{r.name}</h3>
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                  {r.member_count} {r.member_count === 1 ? 'person' : 'people'}
                </span>
              </div>
            </div>
            {r.is_owner && <Chip tone="dark">Everything</Chip>}
          </div>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{r.description || 'No description.'}</p>
          {!r.is_owner && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {r.permissions.length === 0 && <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>No permissions yet.</span>}
              {r.permissions.map((p) => (
                <Chip key={p}>{labelFor[p] ?? p}</Chip>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
            <Button small tone="light" onClick={() => onEdit(r)} disabled={!r.can_manage} title={r.can_manage ? undefined : 'This role has permissions above your own.'}>
              {r.is_owner ? 'Edit description' : 'Edit'}
            </Button>
            {!r.is_owner && (
              <Button small tone="danger" onClick={() => remove(r)} disabled={!r.can_manage || r.member_count > 0} title={r.member_count > 0 ? 'Move everyone off this role first.' : undefined}>
                Delete
              </Button>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function RoleEditor({
  role,
  catalog,
  myPermissions,
  onClose,
  onSaved,
}: {
  role: Role | null;
  catalog: CatalogGroup[];
  /** null = superuser, may grant anything. */
  myPermissions: Set<string> | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [perms, setPerms] = useState<Set<string>>(new Set(role?.permissions ?? []));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOwner = !!role?.is_owner;

  const toggle = (key: string) =>
    setPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveRole({ id: role?.id, name, description, permissions: [...perms] });
      toast.success(role ? `Saved ${name}` : `Created ${name}`);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={role ? `Edit ${role.name}` : 'New role'} onClose={onClose} width={640}>
      <form onSubmit={submit}>
        <Field label="Name">
          <input required value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} placeholder="e.g. Night shift" autoFocus={!role} />
        </Field>
        <Field label="What is this role for?">
          <input value={description} onChange={(e) => setDescription(e.target.value)} style={inputStyle} maxLength={255} />
        </Field>

        {isOwner ? (
          <p style={{ padding: 14, borderRadius: 14, background: 'var(--color-surface-2)', fontSize: 14, lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
            The Owner role always has every permission, including ones added in future steps, so there is nothing to tick here.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, margin: '6px 0 16px' }}>
            {catalog.map((group) => (
              <div key={group.group}>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 8 }}>{group.group}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8 }}>
                  {group.permissions.map((p) => {
                    const mine = !myPermissions || myPermissions.has(p.key);
                    const checked = perms.has(p.key);
                    return (
                      <label
                        key={p.key}
                        title={mine ? undefined : 'You can only give out permissions you have yourself.'}
                        style={{
                          display: 'flex',
                          gap: 10,
                          alignItems: 'flex-start',
                          padding: '10px 12px',
                          borderRadius: 12,
                          border: `1px solid ${checked ? '#9FE6C0' : 'var(--color-border)'}`,
                          background: checked ? '#F2FCF6' : '#fff',
                          cursor: mine ? 'pointer' : 'not-allowed',
                          opacity: mine ? 1 : 0.5,
                        }}
                      >
                        <input type="checkbox" checked={checked} disabled={!mine} onChange={() => toggle(p.key)} style={{ marginTop: 3, accentColor: 'var(--color-primary)', width: 16, height: 16 }} />
                        <span>
                          <span style={{ display: 'block', fontSize: 14, fontWeight: 500 }}>
                            {p.label} {!p.available && <Chip>Later</Chip>}
                          </span>
                          <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{p.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {error && <p style={{ color: '#B42318', fontSize: 14, margin: '0 0 12px' }}>{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button tone="light" onClick={onClose}>
            Cancel
          </Button>
          <Button tone="green" disabled={saving}>
            {saving ? 'Saving…' : role ? 'Save role' : 'Create role'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

const ACTION_ICON: Record<string, IconName> = {
  'role.created': 'roles',
  'role.updated': 'roles',
  'role.deleted': 'roles',
  'member.added': 'users',
  'member.role_changed': 'users',
  'member.disabled': 'logout',
  'member.enabled': 'users',
};

function ActivityTab({ log }: { log: AccessLogEntry[] | null }) {
  if (!log) return <div className="card skeleton" style={{ height: 260 }} />;
  return (
    <section className="card" style={{ padding: 18 }}>
      {log.length === 0 && <p style={{ margin: 8, color: 'var(--color-text-muted)' }}>No changes yet.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {log.map((e, i) => (
          <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 14, background: i % 2 === 0 ? 'var(--color-surface-2)' : 'transparent' }}>
            <span style={{ width: 36, height: 36, borderRadius: '50%', background: '#fff', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon name={ACTION_ICON[e.action] ?? 'roles'} size={17} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14 }}>{e.summary}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>by {e.actor}</div>
            </div>
            <span style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>{formatDateTime(e.created_at)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
