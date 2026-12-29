'use client';

import { memo, useCallback, useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { api, type Register } from '@/lib/api';
import { SUPPORTED_CURRENCIES, currencyLabel } from '@/lib/currency';
import { useToast } from '@/contexts/ToastContext';
import { RevealedSecret, SettingGroup } from '../components/Setting';
import { useDates } from '../components/format';
import { tabHref } from '../routes';

export const POSTab = memo(function POSTab({ products, loadingProducts }: { products: { id: string; active?: number }[]; loadingProducts: boolean }) {
  const t = useTranslations('dashboard.pos');
  const [hasPin, setHasPin] = useState<boolean | null>(null);

  useEffect(() => {
    api.hasPosPin().then(r => setHasPin(r.has_pin)).catch(() => {});
  }, []);

  const count = products.filter(p => p.active === 1).length;
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>{t('title')}</h1><p>{t('launcherDesc')}</p></div>
        <a href="/pos" target="_blank" rel="noopener noreferrer" className="btn-primary">{t('openPos')}</a>
      </div>
      <section className="card stack-s">
        <h2>{t('before')}</h2>
        <ul className="items">
          <li>
            <div>{t('productsTitle')}<div className="muted">{loadingProducts ? '…' : count > 0 ? t('productCount', { count }) : t('noProducts')}</div></div>
            <Link href={tabHref('products')} className="btn">{t('manageProducts')}</Link>
          </li>
          <li>
            <div>{t('pinTitle')}<div className="muted">{hasPin === null ? '…' : hasPin ? t('pinSet') : t('pinNotSet')}</div></div>
            <Link href={tabHref('security')} className="btn">{hasPin ? t('changePin') : t('setupPin')}</Link>
          </li>
        </ul>
      </section>
      <SettingGroup title={t('tills')}><Tills /></SettingGroup>
    </div>
  );
});

type System = 'lightspeed' | 'odoo';

function Tills() {
  const t = useTranslations('dashboard.pos');
  const { showToast } = useToast();
  const { date } = useDates();
  const [tills, setTills] = useState<Register[]>([]);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [system, setSystem] = useState<System>('lightspeed');
  const [label, setLabel] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const [fast, setFast] = useState(false);
  const [created, setCreated] = useState<{ system: System; label: string; token: string } | null>(null);

  const load = useCallback(() => api.listRegisters().then(r => setTills(r.registers)).catch(() => {}), []);
  useEffect(() => { void load(); }, [load]);

  const connect = async () => {
    setBusy(true);
    try {
      const { token } = await api.createRegister({ label: label.trim(), currency, ...(fast && { confirmations: 1 }) });
      setCreated({ system, label: label.trim(), token });
      setAdding(false);
      setLabel('');
      setFast(false);
      await load();
    } catch {
      showToast(t('tillFailed'), true);
    }
    setBusy(false);
  };

  const remove = async (id: string) => {
    if (!confirm(t('tillConfirmRemove'))) return;
    try {
      await api.revokeRegister(id);
      showToast(t('tillRemoved'));
    } catch {
      showToast(t('tillFailed'), true);
    }
    await load();
  };

  return (
    <>
      <p className="muted">{t('tillsHelp')} <Link href="/docs/other-pos" className="link">{t('tillGuide')}</Link></p>
      {created && (
        <RevealedSecret
          title={created.label}
          value={created.system === 'lightspeed' ? `${window.location.origin}/till/lightspeed/${created.token}` : created.token}
          help={t(created.system === 'lightspeed' ? 'tillUrl' : 'tillToken')}
        />
      )}
      {tills.length > 0 && (
        <ul className="items">
          {tills.map(till => (
            <li key={till.id}>
              <div style={{ minWidth: 0 }}>
                <div style={{ overflowWrap: 'anywhere' }}>{till.label}</div>
                <div className="muted">{t('tillMeta', { currency: till.currency, count: till.confirmations })} · {till.last_used_at ? t('tillUsed', { date: date(till.last_used_at) }) : t('tillUnused')}</div>
              </div>
              <button type="button" className="btn btn-danger" onClick={() => void remove(till.id)}>{t('tillRemove')}</button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <form className="stack-s" onSubmit={e => { e.preventDefault(); void connect(); }}>
          <label className="stack-s">{t('tillSystem')}
            <select className="input" value={system} onChange={e => setSystem(e.target.value as System)}>
              <option value="lightspeed">Lightspeed Retail (X-Series)</option>
              <option value="odoo">Odoo</option>
            </select>
          </label>
          <label className="stack-s">{t('tillLabel')}
            <input className="input" required maxLength={50} value={label} onChange={e => setLabel(e.target.value)} />
          </label>
          <label className="stack-s">{t('tillCurrency')}
            <select className="input" value={currency} onChange={e => setCurrency(e.target.value)}>
              {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{currencyLabel(c)}</option>)}
            </select>
          </label>
          <label className="stack-s">{t('tillSpeed')}
            <select className="input" value={fast ? 'fast' : 'safe'} onChange={e => setFast(e.target.value === 'fast')}>
              <option value="safe">{t('tillSafe')}</option>
              <option value="fast">{t('tillFast')}</option>
            </select>
          </label>
          <div className="row">
            <button type="submit" className="btn-primary" disabled={busy || !label.trim()}>{t('tillConnect')}</button>
            <button type="button" className="btn btn-cancel" onClick={() => setAdding(false)}>{t('tillCancel')}</button>
          </div>
        </form>
      ) : (
        <div><button type="button" className="btn" onClick={() => { setAdding(true); setCreated(null); }}>{t('tillAdd')}</button></div>
      )}
    </>
  );
}
