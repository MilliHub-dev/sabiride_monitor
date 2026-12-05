import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api/access';
import { naira } from '../api/money';
import { ELIGIBILITY, SERVICE_TYPES, getCampaign, getCampaigns, getPricingSummary, updateCampaign, type Campaign, type PricingSummary } from '../api/pricing';
import { HeaderActions } from '../components/layout/HeaderSlot';
import DataTable, { type Column } from '../components/ui/DataTable';
import FilterBar from '../components/ui/FilterBar';
import { Button, Chip, Modal, Tabs } from '../components/ui/Kit';
import PageHeader from '../components/ui/PageHeader';
import { PERM, useCan } from '../hooks/useCan';
import { useFilteredList } from '../hooks/useFilteredList';
import { toast } from '../store/useToastStore';
import { formatDateTime } from '../utils/format';
import { Info, Stat } from './people/shared';
import CampaignForm from './pricing/CampaignForm';
import Redemptions from './pricing/Redemptions';
import { ReadOnlyNote } from './pricing/shared';

type Tab = 'campaigns' | 'uses';

function LiveChip({ c }: { c: Campaign }) {
  return c.is_live ? <Chip tone="green">Live</Chip> : <Chip tone={c.not_live_reason === 'Switched off' ? 'grey' : 'amber'}>{c.not_live_reason}</Chip>;
}

function BudgetBar({ c }: { c: Campaign }) {
  if (c.total_budget === null) return <span style={{ color: '#B42318', fontSize: 13 }}>{naira(c.budget_spent)} · no limit</span>;
  const pct = Math.min(100, (c.budget_spent / Math.max(1, c.total_budget)) * 100);
  return (
    <div style={{ minWidth: 140 }}>
      <div style={{ fontSize: 13 }}>
        {naira(c.budget_spent)} <span style={{ color: 'var(--color-text-muted)' }}>of {naira(c.total_budget)}</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: 'var(--color-surface-2)', marginTop: 4, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: pct >= 90 ? '#D92D20' : 'var(--color-primary)' }} />
      </div>
    </div>
  );
}

const columns: Column<Campaign>[] = [
  {
    key: 'name',
    header: 'Discount',
    render: (c) => (
      <div>
        <div style={{ fontWeight: 500 }}>{c.name}</div>
        <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{c.code ? `Code ${c.code}` : 'Automatic'}</div>
      </div>
    ),
  },
  { key: 'value', header: 'Gives', render: (c) => c.display_value.replace('NGN ', '₦') + (c.max_discount_amount ? ` (up to ${naira(c.max_discount_amount)})` : '') },
  { key: 'who', header: 'Who qualifies', render: (c) => `${ELIGIBILITY[c.eligibility]}${c.max_uses_per_user > 1 ? ` · ${c.max_uses_per_user} each` : ''}` },
  { key: 'status', header: 'Status', render: (c) => <LiveChip c={c} /> },
  { key: 'used', header: 'Used', render: (c) => `${c.times_redeemed.toLocaleString()} times · ${(c.unique_users ?? 0).toLocaleString()} people` },
  { key: 'budget', header: 'Budget', render: (c) => <BudgetBar c={c} /> },
  { key: 'ends', header: 'Ends', render: (c) => (c.valid_to ? formatDateTime(c.valid_to) : 'Never') },
];

function CampaignDetails({ id, canManage, onClose, onChanged }: { id: string; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const [c, setC] = useState<Campaign | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    getCampaign(id).then(setC).catch((err) => toast.error(errorMessage(err)));
  }, [id]);
  useEffect(load, [load]);

  if (!c) return null;
  const types = c.service_types.length ? c.service_types.map((t) => SERVICE_TYPES.find((s) => s.key === t)?.label ?? t).join(', ') : 'All ride types';
  return (
    <Modal title={c.name} onClose={onClose} width={900}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
        <LiveChip c={c} />
        {c.code && <Chip tone="dark">{c.code}</Chip>}
        {canManage && (
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <Button
              small
              tone={c.is_active ? 'danger' : 'green'}
              disabled={busy}
              onClick={async () => {
                if (c.is_active && !window.confirm(`Switch off "${c.name}"? Passengers stop getting it straight away. Discounts already given still get paid to drivers.`)) return;
                setBusy(true);
                try {
                  setC(await updateCampaign(c.id, { is_active: !c.is_active }));
                  toast.success(c.is_active ? 'Switched off.' : 'Switched on.');
                  onChanged();
                  load();
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {c.is_active ? 'Switch off' : 'Switch on'}
            </Button>
            <Button small onClick={() => setEditing(true)}>
              Edit
            </Button>
          </span>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
        <Stat label="Times used" value={c.times_redeemed.toLocaleString()} />
        <Stat label="People" value={(c.unique_users ?? 0).toLocaleString()} />
        <Stat label="Cost so far" value={naira(c.budget_spent)} />
        <Stat label="Paid to drivers" value={naira(c.settled_total)} />
        <Stat label="Budget left" value={c.budget_remaining === null ? 'No limit' : naira(c.budget_remaining)} />
      </div>
      <Info label="Gives">{c.display_value.replace('NGN ', '₦') + (c.max_discount_amount ? `, up to ${naira(c.max_discount_amount)}` : '')}</Info>
      <Info label="Passengers see">{c.description || '-'}</Info>
      <Info label="How">{c.auto_apply ? `Automatic${c.code ? `, or with code ${c.code}` : ''}` : `Only with code ${c.code}`}</Info>
      <Info label="Who qualifies">{`${ELIGIBILITY[c.eligibility]}${c.eligibility === 'new_user' ? ` (${c.new_user_days} days)` : ''}, ${c.max_uses_per_user} use${c.max_uses_per_user === 1 ? '' : 's'} each${c.max_uses_total ? `, ${c.max_uses_total.toLocaleString()} in total` : ''}`}</Info>
      <Info label="Ride types">{types}</Info>
      <Info label="Lowest fare">{c.min_fare_amount ? naira(c.min_fare_amount) : 'Any fare'}</Info>
      <Info label="Dates">{`${formatDateTime(c.valid_from)} → ${c.valid_to ? formatDateTime(c.valid_to) : 'no end'}`}</Info>
      <Info label="Priority">{String(c.priority)}</Info>
      <h3 style={{ fontSize: 15, margin: '20px 0 10px' }}>Uses</h3>
      <Redemptions campaignId={c.id} canManage={canManage} onChanged={load} compact />
      {editing && (
        <CampaignForm
          campaign={c}
          onClose={() => setEditing(false)}
          onSaved={() => {
            load();
            onChanged();
          }}
        />
      )}
    </Modal>
  );
}

export default function Discounts() {
  const can = useCan();
  const canManage = can(PERM.pricingManage);
  const [tab, setTab] = useState<Tab>('campaigns');
  const [summary, setSummary] = useState<PricingSummary | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const fetcher = useCallback((params: Record<string, string | number>) => getCampaigns(params), []);
  const list = useFilteredList<Campaign>(fetcher, { state: 'all' });

  const loadSummary = useCallback(() => {
    getPricingSummary().then(setSummary).catch((err) => toast.error(errorMessage(err)));
  }, []);
  useEffect(loadSummary, [loadSummary]);
  const refresh = () => {
    loadSummary();
    list.reload();
  };

  return (
    <div style={{ padding: 24 }}>
      {canManage && (
        <HeaderActions>
          <Button tone="green" onClick={() => setCreating(true)}>
            New discount
          </Button>
        </HeaderActions>
      )}
      {!canManage && <ReadOnlyNote />}
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'campaigns', label: 'Discounts', count: summary?.campaigns_live || undefined },
          { key: 'uses', label: 'Uses & driver payments', count: summary?.discounts_waiting || undefined },
        ]}
      />
      {tab === 'uses' ? (
        <div className="card" style={{ padding: '16px 20px' }}>
          <Redemptions canManage={canManage} onChanged={loadSummary} />
        </div>
      ) : (
        <>
          <PageHeader title="Discounts" count={list.count} noun="discount" />
          <FilterBar
            search={list.filters.search}
            onSearchChange={(v) => list.setFilter('search', v)}
            searchPlaceholder="Name or code"
            onReset={list.reset}
            extras={[
              {
                label: 'Status',
                value: list.filters.state,
                onChange: (v) => list.setFilter('state', v),
                options: [
                  { label: 'Any', value: 'all' },
                  { label: 'Live', value: 'live' },
                  { label: 'Not live', value: 'not_live' },
                  { label: 'Switched off', value: 'off' },
                ],
              },
            ]}
          />
          <DataTable
            columns={columns}
            rows={list.rows}
            rowKey={(c) => c.id}
            loading={list.loading}
            error={list.error}
            emptyMessage="No discounts match these filters"
            page={list.page}
            totalPages={list.totalPages}
            count={list.count}
            onPageChange={list.setPage}
            onRowClick={(c) => setOpen(c.id)}
          />
        </>
      )}
      {open && <CampaignDetails id={open} canManage={canManage} onClose={() => setOpen(null)} onChanged={refresh} />}
      {creating && <CampaignForm campaign={null} onClose={() => setCreating(false)} onSaved={refresh} />}
    </div>
  );
}
