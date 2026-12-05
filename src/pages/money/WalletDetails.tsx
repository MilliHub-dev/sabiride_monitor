import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../../api/access';
import { ADJ_STATUS, adjustWallet, decideAdjustment, getWallet, naira, type Adjustment, type WalletDetail } from '../../api/money';
import { Button, Chip, Field, Modal, Tabs, inputStyle } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { textareaStyle } from '../messages/shared';
import { Info } from '../people/shared';

type Tab = 'transactions' | 'withdrawals' | 'changes';

export const HOLDER_LABEL = { driver: 'Driver', passenger: 'Passenger', staff: 'Team' } as const;

export function StatusChip({ status }: { status: string }) {
  const s = status.toLowerCase();
  const tone = ['completed', 'success', 'successful'].includes(s) ? 'green' : ['failed', 'reversed', 'cancelled'].includes(s) ? 'red' : s === 'pending' ? 'amber' : 'grey';
  return <Chip tone={tone}>{s ? s[0].toUpperCase() + s.slice(1) : '-'}</Chip>;
}

const row = { display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--color-border)', fontSize: 14 } as const;
const muted = { color: 'var(--color-text-muted)', fontSize: 12 } as const;

export function AdjustmentLine({ a, onDecided }: { a: Adjustment; onDecided?: (a: Adjustment) => void }) {
  const [busy, setBusy] = useState(false);
  const s = ADJ_STATUS[a.status];
  const decide = async (action: 'approve' | 'reject') => {
    let note = '';
    if (action === 'reject' && !a.mine) {
      note = window.prompt('Why are you rejecting this change? (optional)') ?? '';
    }
    if (action === 'approve' && !window.confirm(`${a.direction === 'credit' ? 'Add' : 'Take'} ${naira(a.amount)} ${a.direction === 'credit' ? 'to' : 'from'} ${a.user.full_name}'s wallet now?`)) return;
    setBusy(true);
    try {
      const next = await decideAdjustment(a.id, action, note);
      toast.success(next.status === 'applied' ? 'Approved and applied.' : next.status === 'cancelled' ? 'Request cancelled.' : 'Rejected.');
      onDecided?.(next);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={row}>
      <span style={{ minWidth: 0 }}>
        <strong style={{ fontWeight: 600, color: a.direction === 'credit' ? 'var(--color-primary-dark)' : '#B42318' }}>
          {a.direction === 'credit' ? '+' : '−'}
          {naira(a.amount)}
        </strong>{' '}
        {a.reason}
        <div style={muted}>
          Asked by {a.requested_by ?? 'someone'} · {formatDateTime(a.created_at)}
          {a.decided_by && ` · ${a.status === 'applied' ? 'approved' : a.status} by ${a.decided_by}`}
          {a.balance_after !== null && ` · balance ${naira(a.balance_before)} → ${naira(a.balance_after)}`}
        </div>
        {a.decision_note && <div style={{ ...muted, color: '#B42318' }}>{a.decision_note}</div>}
      </span>
      <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
        <Chip tone={s.tone}>{s.label}</Chip>
        {a.status === 'pending' && a.can_decide && (
          <Button small tone="green" disabled={busy} onClick={() => decide('approve')}>
            Approve
          </Button>
        )}
        {a.status === 'pending' && (a.can_decide || a.mine) && (
          <Button small tone="light" disabled={busy} onClick={() => decide('reject')}>
            {a.mine ? 'Cancel' : 'Reject'}
          </Button>
        )}
      </span>
    </div>
  );
}

function AdjustModal({ wallet, onClose, onDone }: { wallet: WalletDetail; onClose: () => void; onDone: (w: WalletDetail) => void }) {
  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(amount.replace(/,/g, ''));
  const valid = n > 0 && reason.trim().length >= 3 && (direction === 'credit' || n <= wallet.balance);
  const big = n > wallet.approval_threshold;

  const submit = async () => {
    setBusy(true);
    try {
      const res = await adjustWallet(wallet.id, { direction, amount, reason: reason.trim() });
      toast.success(res.adjustment.status === 'applied' ? `${direction === 'credit' ? 'Credited' : 'Debited'} ${naira(n)}.` : 'Sent for approval. Someone else with "Manage money" must approve it.');
      onDone(res.wallet);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Credit or debit this wallet" onClose={onClose} width={480}>
      <Tabs<'credit' | 'debit'>
        value={direction}
        onChange={setDirection}
        tabs={[
          { key: 'credit', label: 'Credit (add money)' },
          { key: 'debit', label: 'Debit (take money)' },
        ]}
      />
      <div style={{ fontSize: 14, marginBottom: 12 }}>
        {wallet.user.full_name} holds <strong>{naira(wallet.balance)}</strong>.
      </div>
      <Field label="Amount (₦)" hint={direction === 'debit' ? "A debit can't take the wallet below zero." : undefined}>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} style={inputStyle} placeholder="e.g. 2500" autoFocus />
      </Field>
      {direction === 'debit' && n > wallet.balance && <div style={{ color: '#B42318', fontSize: 13, margin: '-6px 0 10px' }}>That's more than the wallet holds.</div>}
      <Field label="Reason" hint="Shown in the wallet's history and the activity log.">
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} style={textareaStyle} maxLength={500} />
      </Field>
      {big && (
        <div style={{ background: '#FFF1D6', color: '#8A5300', borderRadius: 12, padding: '10px 12px', fontSize: 13, marginBottom: 14 }}>
          Over {naira(wallet.approval_threshold)}: this waits until someone else with "Manage money" approves it.
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button tone={direction === 'credit' ? 'green' : 'danger'} disabled={!valid || busy} onClick={submit}>
          {busy ? 'Working…' : big ? 'Send for approval' : direction === 'credit' ? `Credit ${n > 0 ? naira(n) : ''}` : `Debit ${n > 0 ? naira(n) : ''}`}
        </Button>
      </div>
    </Modal>
  );
}

export default function WalletDetails({ walletId, onClose, onChanged }: { walletId: number; onClose: () => void; onChanged: () => void }) {
  const [w, setW] = useState<WalletDetail | null>(null);
  const [tab, setTab] = useState<Tab>('transactions');
  const [adjusting, setAdjusting] = useState(false);

  const load = useCallback(() => {
    getWallet(walletId).then(setW).catch((err) => toast.error(errorMessage(err)));
  }, [walletId]);
  useEffect(load, [load]);

  const pending = w?.adjustments.filter((a) => a.status === 'pending').length ?? 0;

  return (
    <Modal title={w ? `${w.user.full_name || w.user.email}'s wallet` : 'Wallet'} onClose={onClose} width={820}>
      {!w ? (
        <div className="skeleton" style={{ height: 320, borderRadius: 14 }} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Balance</div>
              <div style={{ fontSize: 34, fontWeight: 600, color: w.balance < 0 ? '#B42318' : undefined }}>{naira(w.balance)}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                {w.is_company && <Chip tone="dark">Company wallet</Chip>}
                {w.holder.map((h) => (
                  <Chip key={h} tone="blue">
                    {HOLDER_LABEL[h]}
                  </Chip>
                ))}
                {w.balance < 0 && <Chip tone="red">Owing</Chip>}
                {!w.is_active && <Chip tone="red">Account switched off</Chip>}
              </div>
            </div>
            {w.can_adjust && (
              <Button tone="dark" onClick={() => setAdjusting(true)}>
                Credit or debit
              </Button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0 28px', marginTop: 12 }}>
            <div>
              <Info label="Email">{w.user.email}</Info>
              <Info label="Phone">{w.user.phone_number ?? '-'}</Info>
            </div>
            <div>
              <Info label="Bank account">{w.virtual_account ? `${w.virtual_account.account_number} · ${w.virtual_account.bank_name}` : 'None'}</Info>
              <Info label="Account name">{w.virtual_account?.account_name ?? '-'}</Info>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <Tabs<Tab>
              value={tab}
              onChange={setTab}
              tabs={[
                { key: 'transactions', label: 'Transactions', count: w.transactions.length },
                { key: 'withdrawals', label: 'Withdrawals', count: w.withdrawals.length },
                { key: 'changes', label: 'Balance changes', count: pending || undefined },
              ]}
            />
          </div>

          {tab === 'transactions' &&
            (w.transactions.length ? (
              <div>
                {w.transactions.map((t) => (
                  <div key={t.id} style={row}>
                    <span style={{ minWidth: 0 }}>
                      {t.type}
                      <div style={muted}>
                        {formatDateTime(t.timestamp)}
                        {t.reference && ` · ${t.reference}`}
                      </div>
                    </span>
                    <span style={{ display: 'flex', gap: 8, alignItems: 'center', whiteSpace: 'nowrap' }}>
                      <strong style={{ fontWeight: 600 }}>{naira(t.amount)}</strong>
                      {t.fee > 0 && <span style={muted}>+ {naira(t.fee)} fee</span>}
                      <StatusChip status={t.status} />
                    </span>
                  </div>
                ))}
                {w.transactions.length === 50 && <div style={{ ...muted, marginTop: 8 }}>Showing the latest 50. See all on the Transactions page.</div>}
              </div>
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No transactions.</div>
            ))}

          {tab === 'withdrawals' &&
            (w.withdrawals.length ? (
              w.withdrawals.map((t) => (
                <div key={t.id} style={row}>
                  <span>
                    {naira(t.amount)} <span style={muted}>including fee</span>
                    <div style={muted}>
                      {formatDateTime(t.created_at)} · {t.reference}
                    </div>
                  </span>
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {t.stuck && <Chip tone="red">Waiting over an hour</Chip>}
                    <StatusChip status={t.status} />
                  </span>
                </div>
              ))
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No withdrawals.</div>
            ))}

          {tab === 'changes' &&
            (w.adjustments.length ? (
              w.adjustments.map((a) => (
                <AdjustmentLine
                  key={a.id}
                  a={a}
                  onDecided={() => {
                    load();
                    onChanged();
                  }}
                />
              ))
            ) : (
              <div style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No balance changes made from the panel.</div>
            ))}
        </>
      )}

      {adjusting && w && (
        <AdjustModal
          wallet={w}
          onClose={() => setAdjusting(false)}
          onDone={(next) => {
            setW(next);
            setTab('changes');
            onChanged();
          }}
        />
      )}
    </Modal>
  );
}
