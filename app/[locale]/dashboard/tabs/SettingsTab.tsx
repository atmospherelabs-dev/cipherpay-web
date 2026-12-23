'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api, type LedgerToken, type MerchantInfo } from '@/lib/api';
import { Spinner } from '@/components/Spinner';
import { validateEmail, validateLength } from '@/lib/validation';
import { useToast } from '@/contexts/ToastContext';
import { currencyLabel, SUPPORTED_CURRENCIES } from '@/lib/currency';
import { RevealedSecret, Setting, SettingGroup } from '../components/Setting';
import { useDates } from '../components/format';

interface SettingsTabProps {
  merchant: MerchantInfo;
  displayCurrency: string;
  setDisplayCurrency: (c: string) => void;
  reloadMerchant: () => Promise<void>;
}

export const SettingsTab = memo(function SettingsTab({
  merchant, displayCurrency, setDisplayCurrency, reloadMerchant,
}: SettingsTabProps) {
  const { showToast } = useToast();
  const t = useTranslations('dashboard.settings');
  const tc = useTranslations('dashboard.common');
  const [name, setName] = useState(merchant.name || '');
  const [email, setEmail] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = async (data: Parameters<typeof api.updateMe>[0], done: string, failed: string): Promise<boolean> => {
    setSaving(true);
    try {
      await api.updateMe(data);
      await reloadMerchant();
      showToast(done);
      return true;
    } catch {
      showToast(failed, true);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateLength(name, 100, t('storeName'));
    if (err) { showToast(err, true); return; }
    void update({ name }, t('toastNameUpdated'), t('toastFailedName'));
  };

  const saveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateEmail(email);
    if (err) { showToast(err, true); return; }
    if (await update({ recovery_email: email }, t('toastEmailSaved'), t('toastFailedEmail'))) {
      setEmail('');
      setEditingEmail(false);
    }
  };

  const removeEmail = () => {
    if (confirm(t('confirmRemoveEmail'))) void update({ recovery_email: '' }, t('toastEmailRemoved'), t('toastFailedRemoveEmail'));
  };

  const deleteAccount = async () => {
    if (!confirm(t('confirmDelete')) || !confirm(t('confirmDelete2'))) return;
    try {
      await api.deleteAccount();
      window.location.href = '/';
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('toastFailedDelete'), true);
    }
  };

  return (
    <div className="stack">
      <h1>{t('generalTitle')}</h1>

      <SettingGroup title={t('groupStore')}>
        <Setting title={t('storeName')} help={t('storeNameHelp')}>
          <form onSubmit={saveName} className="input-row">
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder={t('storeNamePlaceholder')} aria-label={t('storeName')} className="input" />
            <button type="submit" className="btn" disabled={saving || name === (merchant.name || '')}>{tc('save')}</button>
          </form>
        </Setting>
        <Setting title={t('displayCurrency')} help={t('displayCurrencyHelp')}>
          <select value={displayCurrency} aria-label={t('displayCurrency')} className="input" onChange={e => {
            setDisplayCurrency(e.target.value);
            localStorage.setItem('cp_currency', e.target.value);
          }}>
            {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{currencyLabel(c)}</option>)}
          </select>
        </Setting>
        <Setting title={t('crosschainLabel')} help={t('crosschainHint')}>
          <input type="checkbox" role="switch" className="switch" aria-label={t('crosschainLabel')} checked={merchant.crosschain_enabled !== false} disabled={saving}
            onChange={e => void update({ crosschain_enabled: e.target.checked }, t('crosschainSaved'), t('crosschainFailed'))} />
        </Setting>
      </SettingGroup>

      <SettingGroup title={t('groupNotifications')}>
        <Setting title={t('recoveryEmail')} help={t('emailAddHelp')}>
          {merchant.recovery_email_preview && !editingEmail ? (
            <div className="row">
              <span className="grow">{merchant.recovery_email_preview}</span>
              <button type="button" onClick={() => setEditingEmail(true)} className="btn">{t('emailChange')}</button>
              <button type="button" onClick={removeEmail} disabled={saving} className="btn btn-danger">{t('emailRemove')}</button>
            </div>
          ) : (
            <form onSubmit={saveEmail} className="input-row">
              <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={t('emailPlaceholder')} aria-label={t('recoveryEmail')} className="input" />
              <button type="submit" className="btn" disabled={saving || !email}>{tc('save')}</button>
              {editingEmail && <button type="button" onClick={() => { setEditingEmail(false); setEmail(''); }} className="btn btn-cancel">{tc('cancel')}</button>}
            </form>
          )}
        </Setting>
        <Setting title={t('paymentEmailLabel')} help={merchant.has_recovery_email ? t('paymentEmailHelp') : t('paymentEmailNeedsEmail')}>
          <input type="checkbox" role="switch" className="switch" aria-label={t('paymentEmailLabel')}
            checked={merchant.payment_email_notifications === true}
            disabled={saving || (!merchant.has_recovery_email && merchant.payment_email_notifications !== true)}
            onChange={e => void update(
              { payment_email_notifications: e.target.checked },
              t(e.target.checked ? 'paymentEmailEnabled' : 'paymentEmailDisabled'),
              t('paymentEmailFailed'),
            )} />
        </Setting>
      </SettingGroup>

      <SettingGroup title={t('ledgerLinks')}><LedgerLinks /></SettingGroup>

      <SettingGroup title={t('dangerZone')} danger>
        <Setting title={t('deleteAccount')} help={t('dangerDesc')}>
          <div><button type="button" onClick={deleteAccount} className="btn btn-danger">{t('deleteAccount')}</button></div>
        </Setting>
      </SettingGroup>
    </div>
  );
});

function LedgerLinks() {
  const t = useTranslations('dashboard.settings');
  const { date } = useDates();
  const { showToast } = useToast();
  const [tokens, setTokens] = useState<LedgerToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newDays, setNewDays] = useState(90);
  const [revealed, setRevealed] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setTokens(await api.listLedgerTokens()); } catch { /* empty */ }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitCreate = async () => {
    const label = newLabel.trim();
    if (!label) return;
    setCreating(true);
    try {
      const resp = await api.createLedgerToken({ label, expires_days: newDays });
      const url = `${window.location.origin}/ledger/${resp.token}`;
      setRevealed(url);
      setNewLabel('');
      setShowCreate(false);
      showToast(t('ledgerCreated'));
      await load();
    } catch {
      showToast(t('ledgerCreateFailed'), true);
    }
    setCreating(false);
  };

  const submitRevoke = async (id: string) => {
    if (!confirm(t('ledgerRevokeConfirm'))) return;
    try {
      await api.revokeLedgerToken(id);
      showToast(t('ledgerRevoked'));
      if (revealed) setRevealed(null);
      await load();
    } catch {
      showToast(t('ledgerRevokeFailed'), true);
    }
  };

  const active = tokens.filter(tok => !tok.revoked);

  if (loading) return <Spinner />;
  return (
    <>
      <p className="muted">{t('ledgerLinksHelp')}</p>
      {active.length > 0 && (
        <ul className="items">
          {active.map(tok => (
            <li key={tok.id}>
              <div>{tok.label}<div className="muted">{t('ledgerCreatedDate', { date: date(tok.created_at) })}{tok.expires_at && ` · ${t('ledgerExpires', { date: date(tok.expires_at) })}`}</div></div>
              <button type="button" onClick={() => submitRevoke(tok.id)} className="btn btn-danger">{t('ledgerRevoke')}</button>
            </li>
          ))}
        </ul>
      )}
      {revealed && <RevealedSecret title={t('ledgerReady')} value={revealed} help={t('ledgerReadyHelp')} />}
      {showCreate ? (
        <form className="input-row" onSubmit={e => { e.preventDefault(); void submitCreate(); }}>
          <input type="text" required autoFocus maxLength={50} value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder={t('ledgerLabelPlaceholder')} aria-label={t('ledgerLabelPlaceholder')} className="input" />
          <select value={newDays} onChange={e => setNewDays(Number(e.target.value))} aria-label={t('ledgerDays')} className="input">
            {[30, 90, 180, 365].map(d => <option key={d} value={d}>{d} {t('ledgerDays')}</option>)}
          </select>
          <button type="submit" disabled={creating || !newLabel.trim()} className="btn-primary">{t('ledgerCreateConfirm')}</button>
          <button type="button" onClick={() => { setShowCreate(false); setNewLabel(''); }} className="btn btn-cancel">{t('ledgerCreateCancel')}</button>
        </form>
      ) : (
        <div><button type="button" onClick={() => { setShowCreate(true); setRevealed(null); }} className="btn">{t('ledgerCreate')}</button></div>
      )}
    </>
  );
}
