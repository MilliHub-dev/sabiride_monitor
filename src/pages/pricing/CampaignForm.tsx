import { useState, type ReactNode } from 'react';
import { errorMessage } from '../../api/access';
import { naira } from '../../api/money';
import { ELIGIBILITY, SERVICE_TYPES, createCampaign, updateCampaign, type Campaign, type CampaignInput, type DiscountType, type Eligibility, type ServiceType } from '../../api/pricing';
import { Button, Field, Modal, inputStyle } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { textareaStyle } from '../messages/shared';
import { Notice, NumInput, Toggle, grid, str, toNum } from './shared';

const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset style={{ border: 'none', padding: 0, margin: '0 0 8px' }}>
      <legend style={{ fontSize: 13, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--color-text-muted)', marginBottom: 10 }}>{title}</legend>
      {children}
    </fieldset>
  );
}

export default function CampaignForm({ campaign, onClose, onSaved }: { campaign: Campaign | null; onClose: () => void; onSaved: (c: Campaign) => void }) {
  const c = campaign;
  const [name, setName] = useState(c?.name ?? '');
  const [code, setCode] = useState(c?.code ?? '');
  const [description, setDescription] = useState(c?.description ?? '');
  const [autoApply, setAutoApply] = useState(c?.auto_apply ?? true);
  const [priority, setPriority] = useState(str(c?.priority ?? 0));
  const [type, setType] = useState<DiscountType>(c?.discount_type ?? 'fixed_amount');
  const [value, setValue] = useState(str(c?.value));
  const [cap, setCap] = useState(str(c?.max_discount_amount));
  const [minFare, setMinFare] = useState(str(c?.min_fare_amount ?? 0));
  const [types, setTypes] = useState<ServiceType[]>(c?.service_types ?? []);
  const [eligibility, setEligibility] = useState<Eligibility>(c?.eligibility ?? 'first_ride');
  const [newUserDays, setNewUserDays] = useState(str(c?.new_user_days ?? 30));
  const [perUser, setPerUser] = useState(str(c?.max_uses_per_user ?? 1));
  const [total, setTotal] = useState(str(c?.max_uses_total));
  const [budget, setBudget] = useState(str(c?.total_budget));
  const [from, setFrom] = useState(toLocal(c?.valid_from ?? new Date().toISOString()));
  const [to, setTo] = useState(toLocal(c?.valid_to ?? null));
  const [active, setActive] = useState(c?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const v = toNum(value);
  const capN = toNum(cap);
  const example = 5000;
  const exampleOff = Number.isFinite(v) ? Math.min(example, type === 'percentage' ? Math.min((example * v) / 100, Number.isFinite(capN) ? capN : Infinity) : v) : NaN;
  const firstRideClash = eligibility === 'first_ride' && toNum(perUser) > 1;

  const err = (f: string) => errors[f] && <span style={{ display: 'block', color: '#B42318', fontSize: 12, marginTop: -8, marginBottom: 10 }}>{errors[f]}</span>;

  const save = async () => {
    const body: CampaignInput = {
      name: name.trim(),
      code: code.trim() || null,
      description: description.trim(),
      auto_apply: autoApply,
      priority: toNum(priority) as number,
      discount_type: type,
      value: v,
      max_discount_amount: cap.trim() ? capN : null,
      min_fare_amount: toNum(minFare || '0'),
      service_types: types,
      eligibility,
      new_user_days: toNum(newUserDays),
      max_uses_per_user: toNum(perUser),
      max_uses_total: total.trim() ? toNum(total) : null,
      total_budget: budget.trim() ? toNum(budget) : null,
      valid_from: fromLocal(from) ?? new Date().toISOString(),
      valid_to: fromLocal(to),
      is_active: active,
    };
    if (body.total_budget === null && !window.confirm('This discount has no budget limit, so there is no ceiling on what it can cost Sabi Ride. Save anyway?')) return;
    setBusy(true);
    setErrors({});
    try {
      const saved = c ? await updateCampaign(c.id, body) : await createCampaign(body);
      toast.success(c ? 'Discount saved.' : 'Discount created.');
      onSaved(saved);
      onClose();
    } catch (e) {
      const fieldErrors = (e as { response?: { data?: { errors?: Record<string, string> } } }).response?.data?.errors;
      if (fieldErrors) setErrors(fieldErrors);
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={c ? `Edit: ${c.name}` : 'New discount'} onClose={onClose} width={680}>
      {c && c.times_redeemed > 0 && <Notice>Changes apply to rides from now on. The {c.times_redeemed.toLocaleString()} discounts already given keep their amounts.</Notice>}
      <Group title="Discount">
        <Field label="Name (only the team sees this)">
          <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} maxLength={120} placeholder="Launch - ₦1,000 off first ride" />
        </Field>
        {err('name')}
        <Field label="What passengers see" hint="For example: ₦1,000 off your first ride">
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} style={textareaStyle} maxLength={2000} />
        </Field>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }} role="radiogroup" aria-label="Discount type">
          {(
            [
              ['fixed_amount', 'Amount off (₦)'],
              ['percentage', 'Percentage off (%)'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={type === k} className={`pill-btn${type === k ? ' dark' : ''}`} onClick={() => setType(k)}>
              {label}
            </button>
          ))}
        </div>
        <div style={grid(180)}>
          <Field label={type === 'percentage' ? 'Percentage off' : 'Amount off'}>
            <NumInput value={value} onChange={setValue} prefix={type === 'percentage' ? undefined : '₦'} suffix={type === 'percentage' ? '%' : undefined} />
          </Field>
          {type === 'percentage' && (
            <Field label="Most it can take off (₦)" hint="Strongly recommended">
              <NumInput value={cap} onChange={setCap} prefix="₦" />
            </Field>
          )}
          <Field label="Only for fares of at least">
            <NumInput value={minFare} onChange={setMinFare} prefix="₦" />
          </Field>
        </div>
        {err('value')}
        {err('max_discount_amount')}
        {Number.isFinite(exampleOff) && (
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: -6, marginBottom: 14 }}>
            On a {naira(example)} fare the passenger pays {naira(example - exampleOff)} and Sabi Ride pays the driver {naira(exampleOff)}.
          </div>
        )}
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 6 }}>Ride types (none ticked = all)</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginBottom: 14 }}>
          {SERVICE_TYPES.map((s) => (
            <label key={s.key} style={{ fontSize: 14, display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={types.includes(s.key)} onChange={(e) => setTypes(e.target.checked ? [...types, s.key] : types.filter((t) => t !== s.key))} />
              {s.label}
            </label>
          ))}
        </div>
      </Group>

      <Group title="How passengers get it">
        <Toggle checked={autoApply} onChange={setAutoApply} label="Apply automatically" hint="Given to every qualifying fare with no code. Switch off to give it only to people who type the code." />
        <div style={grid(180)}>
          <Field label={autoApply ? 'Promo code (optional)' : 'Promo code'} hint="Letters and numbers, e.g. WKND20">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ''))} style={inputStyle} maxLength={32} />
          </Field>
          <Field label="Priority" hint="If several discounts fit a ride, the highest wins">
            <NumInput value={priority} onChange={setPriority} />
          </Field>
        </div>
        {err('code')}
      </Group>

      <Group title="Who qualifies">
        <Field label="Eligibility">
          <select value={eligibility} onChange={(e) => setEligibility(e.target.value as Eligibility)} style={inputStyle}>
            {Object.entries(ELIGIBILITY).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        {err('eligibility')}
        <div style={grid(160)}>
          {eligibility === 'new_user' && (
            <Field label="Days after sign-up">
              <NumInput value={newUserDays} onChange={setNewUserDays} suffix="days" />
            </Field>
          )}
          <Field label="Uses per person">
            <NumInput value={perUser} onChange={setPerUser} />
          </Field>
          <Field label="Total uses (blank = no limit)">
            <NumInput value={total} onChange={setTotal} />
          </Field>
        </div>
        {firstRideClash && (
          <Notice tone="warn">
            “First completed ride only” gives one discount per person. To discount each person's first {perUser} rides, choose “Every qualifying ride” and keep {perUser} uses per person.
          </Notice>
        )}
      </Group>

      <Group title="Budget and dates">
        <Field label="Total budget" hint="The most this discount can ever cost Sabi Ride. It stops by itself when this is used up.">
          <NumInput value={budget} onChange={setBudget} prefix="₦" />
        </Field>
        {err('total_budget')}
        {!budget.trim() && <Notice tone="warn">No budget set: there is no ceiling on what this discount can cost.</Notice>}
        <div style={grid(200)}>
          <Field label="Starts">
            <input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} style={inputStyle} />
          </Field>
          <Field label="Ends (blank = never)">
            <input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} style={inputStyle} />
          </Field>
        </div>
        {err('valid_to')}
        <Toggle checked={active} onChange={setActive} label="Switched on" />
      </Group>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button tone="green" disabled={busy || !name.trim() || !Number.isFinite(v) || firstRideClash} onClick={save}>
          {c ? 'Save changes' : 'Create discount'}
        </Button>
      </div>
    </Modal>
  );
}
