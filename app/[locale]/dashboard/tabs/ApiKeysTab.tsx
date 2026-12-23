'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { api, type ApiKeySummary, type ApiKeyType, type MerchantInfo } from '@/lib/api';
import { CopyButton } from '@/components/CopyButton';
import { Spinner } from '@/components/Spinner';
import { useToast } from '@/contexts/ToastContext';
import { RevealedSecret, Setting, SettingGroup } from '../components/Setting';
import { useDates } from '../components/format';

export const ApiKeysTab = memo(function ApiKeysTab({ merchant }: { merchant: MerchantInfo }) {
  const t = useTranslations('dashboard.settings');
  const { showToast } = useToast();
  const [newKey, setNewKey] = useState<string | null>(null);

  const regenerate = async () => {
    if (!confirm(t('confirmRegenApiKey'))) return;
    try {
      setNewKey((await api.regenerateApiKey()).api_key);
      showToast(t('toastApiKeyRegen'));
    } catch { showToast(t('toastFailedRegen'), true); }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>{t('apiKeys')}</h1><p>{t('apiKeysIntro')}</p></div>
        <Link href="/docs/quickstart" className="btn">{t('readDocs')}</Link>
      </div>
      <SettingGroup title={t('scopedKeys')}><ScopedKeys /></SettingGroup>
      <SettingGroup title={t('groupAccount')}>
        <Setting title={t('mainKey')} help={t('mainKeyHelp')}>
          {newKey && <RevealedSecret title={t('newSecret')} value={newKey} />}
          <div><button type="button" onClick={regenerate} className="btn">{t('regenApiKey')}</button></div>
        </Setting>
        <Setting title={t('derivedAddress')} help={t('derivedAddressHelp')}>
          <div className="copy-box">{merchant.payment_address}</div>
          <div><CopyButton text={merchant.payment_address} label={t('copyLabel')} /></div>
        </Setting>
      </SettingGroup>
    </div>
  );
});

function ScopedKeys() {
  const t = useTranslations('dashboard.settings');
  const { date } = useDates();
  const { showToast } = useToast();
  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<ApiKeyType>('restricted');
  const [revealed, setRevealed] = useState<{ key: string; label: string } | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const resp = await api.listApiKeys();
      setKeys(resp.keys);
    } catch { /* empty */ }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const submitCreate = async () => {
    const label = newLabel.trim();
    if (!label) { showToast(t('scopedKeysToastLabelRequired'), true); return; }
    setCreating(true);
    try {
      const resp = await api.createApiKey({ type: newType, label });
      setRevealed({ key: resp.key, label: resp.label });
      setNewLabel('');
      setShowCreate(false);
      showToast(t('scopedKeysToastCreated'));
      await load();
    } catch {
      showToast(t('scopedKeysToastFailed'), true);
    }
    setCreating(false);
  };

  const submitRevoke = async (id: string) => {
    if (!confirm(t('scopedKeysConfirmRevoke'))) return;
    setRevoking(id);
    try {
      await api.revokeApiKey(id);
      showToast(t('scopedKeysToastRevoked'));
      await load();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : t('scopedKeysToastRevokeFailed');
      showToast(msg, true);
    }
    setRevoking(null);
  };

  if (loading) return <Spinner />;
  return (
    <>
      <p className="muted">{t('scopedKeysHelp')}</p>
      {revealed && <RevealedSecret title={`${t('newSecret')} · ${revealed.label}`} value={revealed.key} />}
      {keys.length > 0 && (
        <ul className="items">
          {keys.map(k => (
            <li key={k.id}>
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 8 }}>{k.label}<span className="status-badge">{k.key_type === 'restricted' ? t('scopedKeysTypeBadgeRestricted') : t('scopedKeysTypeBadgeFull')}</span></div>
                <div className="muted"><span className="mono">{k.key_prefix}…</span> · {t('scopedKeysCreated', { date: date(k.created_at) })} · {k.last_used_at ? t('scopedKeysLastUsed', { date: date(k.last_used_at) }) : t('scopedKeysNeverUsed')}</div>
              </div>
              <button type="button" onClick={() => submitRevoke(k.id)} disabled={revoking === k.id} className="btn btn-danger">{t('scopedKeysRevoke')}</button>
            </li>
          ))}
        </ul>
      )}
      {showCreate ? (
        <form className="stack-s" onSubmit={e => { e.preventDefault(); void submitCreate(); }}>
          <input type="text" required autoFocus maxLength={100} value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder={t('scopedKeysLabelPlaceholder')} aria-label={t('scopedKeysLabelPlaceholder')} className="input" />
          {(['restricted', 'full'] as const).map(type => (
            <label key={type} className="row" style={{ gap: 8, minHeight: 32 }}>
              <input type="radio" name="key-type" checked={newType === type} onChange={() => setNewType(type)} />
              {type === 'restricted' ? t('scopedKeysTypeRestricted') : t('scopedKeysTypeFull')}
            </label>
          ))}
          <div className="row">
            <button type="submit" disabled={creating} className="btn-primary">{t('scopedKeysCreateConfirm')}</button>
            <button type="button" onClick={() => { setShowCreate(false); setNewLabel(''); }} className="btn btn-cancel">{t('scopedKeysCreateCancel')}</button>
          </div>
        </form>
      ) : (
        <div><button type="button" onClick={() => { setShowCreate(true); setRevealed(null); }} className="btn-primary">{t('scopedKeysCreate')}</button></div>
      )}
    </>
  );
}
