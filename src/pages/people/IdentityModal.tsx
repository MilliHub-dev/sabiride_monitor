import { useState } from 'react';
import { errorMessage } from '../../api/access';
import { APP_MODE, decideIdentity, setAppMode, type Account, type AppMode, type IdentityCheck, type IdentityRow } from '../../api/accounts';
import { Button, Chip, Field, Modal } from '../../components/ui/Kit';
import { toast } from '../../store/useToastStore';
import { formatDateTime } from '../../utils/format';
import { textareaStyle } from '../messages/shared';
import { Info } from './shared';

/** One selfie identity check: the photo, the result, and a manual decision. */
export function IdentityModal({ check, name, canDecide, onClose, onDecided }: { check: IdentityCheck; name: string; canDecide: boolean; onClose: () => void; onDecided: (row: IdentityRow) => void }) {
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <Modal title={`Identity check: ${name}`} onClose={onClose} width={640}>
      <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: 18, alignItems: 'start' }}>
        <div style={{ width: 180, height: 220, borderRadius: 14, background: 'var(--color-surface-2)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'var(--color-text-muted)', textAlign: 'center', padding: check.selfie_url && !photoFailed ? 0 : 12 }}>
          {check.selfie_url && !photoFailed ? (
            <a href={check.selfie_url} target="_blank" rel="noreferrer" title="Open full size">
              <img src={check.selfie_url} alt={`Selfie of ${name}`} onError={() => setPhotoFailed(true)} style={{ width: 180, height: 220, objectFit: 'cover', display: 'block' }} />
            </a>
          ) : check.selfie_url ? (
            'The selfie link no longer opens (Dojah links can expire).'
          ) : (
            'No selfie was sent with this check.'
          )}
        </div>
        <div>
          <Info label="Result">{check.is_verified ? <Chip tone="green">Passed</Chip> : <Chip tone="red">Not passed</Chip>}</Info>
          <Info label="Reason">{check.reason || '-'}</Info>
          <Info label="Kind">{check.mode || '-'}</Info>
          <Info label="Dojah reference">{check.reference}</Info>
          <Info label="Last changed">{formatDateTime(check.updated_at)}</Info>
          {check.verification_url && (
            <Info label="On Dojah">
              <a href={check.verification_url} target="_blank" rel="noreferrer">
                Open the check
              </a>
            </Info>
          )}
        </div>
      </div>
      {canDecide && (
        <div style={{ marginTop: 18 }}>
          <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>Change the result by hand</h3>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }} role="radiogroup" aria-label="Result">
            <button type="button" role="radio" aria-checked={verdict === true} className={`pill-btn${verdict === true ? ' dark' : ''}`} onClick={() => setVerdict(true)}>
              Passed
            </button>
            <button type="button" role="radio" aria-checked={verdict === false} className={`pill-btn${verdict === false ? ' dark' : ''}`} onClick={() => setVerdict(false)}>
              Not passed
            </button>
          </div>
          <Field label="Reason" hint="Saved on the check and in the activity log with your name.">
            <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} style={textareaStyle} maxLength={500} placeholder="e.g. Compared the selfie with the NIN photo" />
          </Field>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button tone="light" onClick={onClose}>
              Back
            </Button>
            <Button
              tone="green"
              disabled={verdict === null || reason.trim().length < 3 || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const row = await decideIdentity(check.id, verdict as boolean, reason.trim());
                  toast.success(verdict ? 'Marked passed.' : 'Marked not passed.');
                  onDecided(row);
                  onClose();
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Save
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Switch which app a person is treated as using. */
export function AppModeModal({ account, onClose, onDone }: { account: Account; onClose: () => void; onDone: () => void }) {
  const options = (account.app_modes ?? []).filter((m) => m !== account.active_profile_type);
  const [mode, setMode] = useState<AppMode | null>(options.length === 1 ? options[0] : null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Switch app mode" onClose={onClose} width={480}>
      <p style={{ fontSize: 14, lineHeight: 1.5, marginTop: 0 }}>
        {account.full_name} is in <strong>{APP_MODE[account.active_profile_type] ?? account.active_profile_type}</strong> mode. Use this when their app treats them as the wrong kind of user. It can't be done during a trip or while they're online in the driver app.
      </p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }} role="radiogroup" aria-label="Mode">
        {options.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} className={`pill-btn${mode === m ? ' dark' : ''}`} onClick={() => setMode(m)}>
            {APP_MODE[m]}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button tone="light" onClick={onClose}>
          Back
        </Button>
        <Button
          tone="green"
          disabled={!mode || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await setAppMode(account.user_id, mode as AppMode);
              toast.success(`Switched to ${APP_MODE[mode as AppMode]} mode. They may need to sign in again.`);
              onDone();
              onClose();
            } catch (err) {
              toast.error(errorMessage(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          Switch
        </Button>
      </div>
    </Modal>
  );
}
