'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api, type MerchantInfo, type PasskeyInfo } from '@/lib/api';
import { Spinner } from '@/components/Spinner';
import { useToast } from '@/contexts/ToastContext';
import { supportsWebAuthn, bufferToBase64url, base64urlToBuffer } from '@/contexts/AuthContext';
import { RevealedSecret, Setting, SettingGroup } from '../components/Setting';
import { useDates } from '../components/format';

interface SecurityTabProps {
  merchant: MerchantInfo;
  reloadMerchant: () => Promise<void>;
}

export const SecurityTab = memo(function SecurityTab({ merchant, reloadMerchant }: SecurityTabProps) {
  const t = useTranslations('dashboard.settings');
  const tp = useTranslations('dashboard.passkeys');
  const tpos = useTranslations('pos.settings');
  const { showToast } = useToast();
  const { date } = useDates();
  const [newToken, setNewToken] = useState<string | null>(null);

  const regenerateToken = async () => {
    if (!confirm(t('confirmRegenDashToken'))) return;
    try {
      setNewToken((await api.regenerateDashboardToken()).dashboard_token);
      showToast(t('toastDashTokenRegen'));
    } catch { showToast(t('toastFailedRegen'), true); }
  };

  return (
    <div className="stack">
      <h1>{t('sectionSecurity')}</h1>
      <SettingGroup title={t('groupSignIn')}>
        <PasskeySettings merchant={merchant} reloadMerchant={reloadMerchant} />
        <Setting title={t('dashToken')} help={<>{t('dashTokenHelp')}{merchant.last_token_login_at && <><br />{tp('lastTokenLogin', { date: date(merchant.last_token_login_at) })}</>}</>}>
          {newToken && <RevealedSecret title={t('newSecret')} value={newToken} />}
          <div><button type="button" onClick={regenerateToken} className="btn">{t('regenDashToken')}</button></div>
        </Setting>
      </SettingGroup>
      <SettingGroup title={tpos('title')}><POSPinSettings /></SettingGroup>
    </div>
  );
});

function PasskeySettings({ merchant, reloadMerchant }: { merchant: MerchantInfo; reloadMerchant: () => Promise<void> }) {
  const tp = useTranslations('dashboard.passkeys');
  const { date } = useDates();
  const { showToast } = useToast();
  const [passkeys, setPasskeys] = useState<PasskeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [step, setStep] = useState<'idle' | 'confirm' | 'registering'>('idle');
  const [token, setToken] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [confirmAction, setConfirmAction] = useState<{ type: 'add' } | { type: 'delete'; id: string } | null>(null);

  const webauthnOk = typeof window !== 'undefined' && supportsWebAuthn();

  const loadPasskeys = useCallback(async () => {
    try {
      const resp = await api.listPasskeys();
      setPasskeys(resp.passkeys);
    } catch { /* empty */ }
    setLoading(false);
  }, []);

  useEffect(() => { loadPasskeys(); }, [loadPasskeys]);

  const resetFlow = () => {
    setStep('idle');
    setToken('');
    setTokenError('');
    setConfirmAction(null);
  };

  const startAdd = () => {
    setConfirmAction({ type: 'add' });
    setStep('confirm');
    setToken('');
    setTokenError('');
  };

  const startDelete = (id: string) => {
    setConfirmAction({ type: 'delete', id });
    setStep('confirm');
    setToken('');
    setTokenError('');
  };

  const submitConfirm = async () => {
    if (!token.startsWith('cpay_dash_')) {
      setTokenError(tp('reauthInvalid'));
      return;
    }
    try {
      await api.passkeyReauth({ token });
    } catch {
      setTokenError(tp('reauthFailed'));
      return;
    }

    if (confirmAction?.type === 'add') {
      setStep('registering');
      setAdding(true);
      try {
        const { challenge_id, options } = await api.passkeyRegisterBegin();

        const publicKey: PublicKeyCredentialCreationOptions = {
          challenge: base64urlToBuffer(options.publicKey.challenge),
          rp: options.publicKey.rp,
          user: {
            ...options.publicKey.user,
            id: base64urlToBuffer(options.publicKey.user.id),
          },
          pubKeyCredParams: options.publicKey.pubKeyCredParams,
          timeout: options.publicKey.timeout,
          attestation: options.publicKey.attestation || 'none',
          excludeCredentials: (options.publicKey.excludeCredentials || []).map(
            (c: { id: string; type: string; transports?: string[] }) => ({
              id: base64urlToBuffer(c.id),
              type: c.type,
              transports: c.transports,
            }),
          ),
          authenticatorSelection: options.publicKey.authenticatorSelection,
        };

        const credential = await navigator.credentials.create({ publicKey }) as PublicKeyCredential;
        if (!credential) { setAdding(false); resetFlow(); return; }

        const attestResp = credential.response as AuthenticatorAttestationResponse;
        const serialized = {
          id: credential.id,
          rawId: bufferToBase64url(credential.rawId),
          type: credential.type,
          response: {
            attestationObject: bufferToBase64url(attestResp.attestationObject),
            clientDataJSON: bufferToBase64url(attestResp.clientDataJSON),
          },
        };

        await api.passkeyRegisterComplete({ challenge_id, credential: serialized });
        showToast(tp('added'));
        await loadPasskeys();
        await reloadMerchant();
      } catch {
        showToast(tp('addFailed'), true);
      }
      setAdding(false);
      resetFlow();

    } else if (confirmAction?.type === 'delete') {
      setDeletingId(confirmAction.id);
      try {
        await api.deletePasskey(confirmAction.id);
        showToast(tp('removed'));
        await loadPasskeys();
        await reloadMerchant();
      } catch {
        showToast(tp('removeFailed'), true);
      }
      setDeletingId(null);
      resetFlow();
    }
  };

  if (!webauthnOk) return null;

  return (
    <Setting title={tp('title')} help={tp('description')}>
      {loading ? <Spinner /> : (
        <>
          {passkeys.length > 0 && (
            <ul className="items">
              {passkeys.map(pk => (
                <li key={pk.id}>
                  <div>{pk.label || tp('defaultLabel')}<div className="muted">{tp('addedOn', { date: date(pk.created_at) })}{pk.last_used_at && ` · ${tp('lastUsed', { date: date(pk.last_used_at) })}`}</div></div>
                  <button type="button" onClick={() => startDelete(pk.id)} disabled={deletingId === pk.id || step !== 'idle'} className="btn btn-danger">{tp('remove')}</button>
                </li>
              ))}
            </ul>
          )}
          {step === 'confirm' && (
            <form className="stack-s" onSubmit={e => { e.preventDefault(); void submitConfirm(); }}>
              <label className="field">
                {confirmAction?.type === 'add' ? tp('confirmAddTitle') : tp('confirmRemoveTitle')}. {tp('reauthDesc')}
                <input type="password" autoFocus value={token} onChange={e => { setToken(e.target.value); setTokenError(''); }} placeholder="cpay_dash_..." className="input mono" aria-invalid={!!tokenError} />
              </label>
              {tokenError && <p role="alert" style={{ color: 'var(--cp-red)' }}>{tokenError}</p>}
              <div className="row">
                <button type="submit" className="btn-primary">{tp('reauthSubmit')}</button>
                <button type="button" onClick={resetFlow} className="btn btn-cancel">{tp('cancel')}</button>
              </div>
            </form>
          )}
          {step === 'registering' && <p className="row muted" role="status"><Spinner /> {tp('waitingBrowser')}</p>}
          {step === 'idle' && <div><button type="button" onClick={startAdd} disabled={adding} className={passkeys.length ? 'btn' : 'btn-primary'}>{tp('addPasskey')}</button></div>}
        </>
      )}
    </Setting>
  );
}

function POSPinSettings() {
  const tp = useTranslations('pos.settings');
  const tc = useTranslations('dashboard.common');
  const { showToast } = useToast();
  const [hasPin, setHasPin] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.hasPosPin()
      .then(r => setHasPin(r.has_pin))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const handleSave = async () => {
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      showToast(tp('tooShort'), true);
      return;
    }
    if (newPin !== confirmPin) {
      showToast(tp('mismatch'), true);
      return;
    }
    setSaving(true);
    try {
      await api.setPosPin(newPin);
      setHasPin(true);
      setEditing(false);
      setNewPin('');
      setConfirmPin('');
      showToast(tp('saved'));
    } catch {
      showToast(tp('failed'), true);
    }
    setSaving(false);
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await api.removePosPin();
      setHasPin(false);
      showToast(tp('removed'));
    } catch {
      showToast(tp('failed'), true);
    }
    setSaving(false);
  };

  if (!loaded) return <Spinner />;

  const field = (label: string, value: string, set: (v: string) => void, autoFocus = false) => (
    <label className="field">
      {label}
      <input type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus={autoFocus} value={value} onChange={e => set(e.target.value.replace(/\D/g, '').slice(0, 4))} className="input mono" style={{ maxWidth: 160 }} />
    </label>
  );

  return (
    <Setting title={hasPin ? tp('currentPin') : tp('noPin')} help={tp('description')}>
      {editing ? (
        <form className="stack-s" onSubmit={e => { e.preventDefault(); void handleSave(); }}>
          {field(tp('newPinLabel'), newPin, setNewPin, true)}
          {field(tp('confirmLabel'), confirmPin, setConfirmPin)}
          <div className="row">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? tp('saving') : tp('save')}</button>
            <button type="button" className="btn btn-cancel" onClick={() => { setEditing(false); setNewPin(''); setConfirmPin(''); }}>{tc('cancel')}</button>
          </div>
        </form>
      ) : (
        <div className="row">
          <button type="button" className="btn" onClick={() => setEditing(true)}>{hasPin ? tp('changePin') : tp('setPin')}</button>
          {hasPin && <button type="button" className="btn btn-danger" onClick={handleRemove} disabled={saving}>{tp('removePin')}</button>}
        </div>
      )}
    </Setting>
  );
}
