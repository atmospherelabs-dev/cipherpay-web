'use client';

import { memo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api, type MerchantInfo } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';
import { Setting } from '../components/Setting';
import { Status } from '../components/Status';
import { ShopifySetup } from './ShopifySetup';

interface IntegrationsTabProps {
  merchant: MerchantInfo;
  reloadMerchant: () => Promise<void>;
}

export const IntegrationsTab = memo(function IntegrationsTab({ merchant, reloadMerchant }: IntegrationsTabProps) {
  const t = useTranslations('dashboard.settings');
  return (
    <div className="stack">
      <h1>{t('sectionIntegrations')}</h1>
      <section className="card"><ShopifySetup merchant={merchant} /></section>
      <section className="card settings-group"><LumaSettings merchant={merchant} reloadMerchant={reloadMerchant} /></section>
    </div>
  );
});

function LumaSettings({ merchant, reloadMerchant }: IntegrationsTabProps) {
  const t = useTranslations('dashboard.luma');
  const { showToast } = useToast();
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (value: string) => {
    setSaving(true);
    try {
      await api.updateMe({ luma_api_key: value });
      showToast(value ? t('toastKeySaved') : t('toastKeyRemoved'));
      setKey('');
      await reloadMerchant();
    } catch {
      showToast(t('toastKeyFailed'), true);
    }
    setSaving(false);
  };

  return (
    <Setting title={t('title')} help={t('apiKeyHelp')} badge={merchant.has_luma_key && <Status status="connected" />}>
      <form className="input-row" onSubmit={e => { e.preventDefault(); void save(key.trim()); }}>
        <input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder={merchant.has_luma_key ? '••••••••••••••••' : t('apiKeyPlaceholder')} aria-label={t('apiKeyLabel')} className="input mono" />
        <button type="submit" className="btn" disabled={saving || !key.trim()}>{saving ? t('savingKey') : t('saveKey')}</button>
        {merchant.has_luma_key && <button type="button" className="btn btn-danger" disabled={saving} onClick={() => void save('')}>{t('removeKey')}</button>}
      </form>
    </Setting>
  );
}
