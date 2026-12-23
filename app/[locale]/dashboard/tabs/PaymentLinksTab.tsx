'use client';

import { memo, useState, useEffect, useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { api, type PaymentLink, type Product } from '@/lib/api';
import { CopyButton } from '@/components/CopyButton';
import { Spinner } from '@/components/Spinner';
import { useToast } from '@/contexts/ToastContext';
import { currencySymbol } from '@/lib/currency';
import type { TabAction } from '../DashboardClient';
import { tabHref } from '../routes';
import { Status } from '../components/Status';

interface PaymentLinksTabProps {
  products: Product[];
  checkoutOrigin: string;
  initialAction?: TabAction;
  clearAction?: () => void;
}

type LinkView = 'payment' | 'donation';

export const PaymentLinksTab = memo(function PaymentLinksTab({
  products, checkoutOrigin, initialAction, clearAction,
}: PaymentLinksTabProps) {
  const { showToast } = useToast();
  const t = useTranslations('dashboard.links');
  const tc = useTranslations('dashboard.common');
  const locale = useLocale();
  const [links, setLinks] = useState<PaymentLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [view, setView] = useState<LinkView>('payment');

  useEffect(() => {
    if (initialAction === 'create-link') {
      setShowCreate(true);
      clearAction?.();
    }
    if (initialAction === 'create-donation-link') {
      setView('donation');
      setShowCreate(true);
      clearAction?.();
    }
  }, [initialAction, clearAction]);

  const loadLinks = useCallback(async () => {
    try {
      const data = await api.listPaymentLinks();
      setLinks(data);
    } catch {
      showToast(t('loadFailed'), true);
    } finally {
      setLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => { loadLinks(); }, [loadLinks]);

  const paymentLinks = links.filter(l => l.mode !== 'donation');
  const donationLinks = links.filter(l => l.mode === 'donation');
  const filtered = view === 'payment' ? paymentLinks : donationLinks;

  // Payment link create form state
  const [selectedPriceId, setSelectedPriceId] = useState('');
  const [linkName, setLinkName] = useState('');
  const [successUrl, setSuccessUrl] = useState('');
  const [creating, setCreating] = useState(false);

  // Donation link create/edit form state
  const [donName, setDonName] = useState('');
  const [donMission, setDonMission] = useState('');
  const [donThankYou, setDonThankYou] = useState('');
  const [donCurrency, setDonCurrency] = useState('USD');
  const [donSuggested, setDonSuggested] = useState('10, 25, 50, 100');
  const [donCampaignName, setDonCampaignName] = useState('');
  const [donCampaignGoal, setDonCampaignGoal] = useState('');
  const [donContactEmail, setDonContactEmail] = useState('');
  const [donWebsiteUrl, setDonWebsiteUrl] = useState('');
  const [donCoverImage, setDonCoverImage] = useState('');
  const [donCoverPosition, setDonCoverPosition] = useState('center top');
  const [donSocialShare, setDonSocialShare] = useState('');
  const [donListed, setDonListed] = useState(true);
  const [editingLink, setEditingLink] = useState<PaymentLink | null>(null);

  const allPrices = products
    .filter(p => p.active && p.prices?.length)
    .flatMap(p => (p.prices || []).filter(pr => pr.active).map(pr => ({
      priceId: pr.id,
      label: `${p.name} — ${pr.unit_amount} ${pr.currency}`,
      productName: p.name,
    })));

  const handleCreatePaymentLink = async () => {
    if (!selectedPriceId) return;
    setCreating(true);
    try {
      await api.createPaymentLink({
        price_id: selectedPriceId,
        name: linkName || undefined,
        success_url: successUrl || undefined,
      });
      showToast(t('created'));
      setShowCreate(false);
      setSelectedPriceId('');
      setLinkName('');
      setSuccessUrl('');
      loadLinks();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : t('createFailed'), true);
    } finally {
      setCreating(false);
    }
  };

  const handleCreateDonationLink = async () => {
    if (!donName.trim()) return;
    setCreating(true);
    try {
      const suggestedAmounts = donSuggested
        .split(',')
        .map(s => Math.round(parseFloat(s.trim()) * 100))
        .filter(n => !isNaN(n) && n > 0);

      await api.createDonationLink({
        name: donName.trim(),
        mission: donMission.trim() || undefined,
        thank_you: donThankYou.trim() || undefined,
        currency: donCurrency,
        suggested_amounts: suggestedAmounts.length > 0 ? suggestedAmounts : undefined,
        campaign_name: donCampaignName.trim() || undefined,
        campaign_goal: donCampaignGoal ? Math.round(parseFloat(donCampaignGoal) * 100) : undefined,
        contact_email: donContactEmail.trim() || undefined,
        website_url: donWebsiteUrl.trim() || undefined,
        cover_image_url: donCoverImage.trim() || undefined,
        cover_image_position: donCoverPosition || undefined,
        social_share_text: donSocialShare.trim() || undefined,
      });
      showToast(t('created'));
      setShowCreate(false);
      setEditingLink(null);
      resetDonationForm();
      loadLinks();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : t('createFailed'), true);
    } finally {
      setCreating(false);
    }
  };

  const resetDonationForm = () => {
    setDonName('');
    setDonMission('');
    setDonThankYou('');
    setDonCurrency('USD');
    setDonSuggested('10, 25, 50, 100');
    setDonCampaignName('');
    setDonCampaignGoal('');
    setDonContactEmail('');
    setDonWebsiteUrl('');
    setDonCoverImage('');
    setDonCoverPosition('center top');
    setDonSocialShare('');
    setDonListed(true);
  };

  const handleEditDonation = (link: PaymentLink) => {
    const dc = link.donation_config;
    setEditingLink(link);
    setDonName(link.name || '');
    setDonMission(dc?.mission || '');
    setDonThankYou(dc?.thank_you || '');
    setDonCurrency(dc?.currency || 'USD');
    setDonSuggested(
      dc?.suggested_amounts
        ? dc.suggested_amounts.map(a => (a / 100).toString()).join(', ')
        : '10, 25, 50, 100'
    );
    setDonCampaignName(dc?.campaign_name || '');
    setDonCampaignGoal(dc?.campaign_goal ? (dc.campaign_goal / 100).toString() : '');
    setDonContactEmail(dc?.contact_email || '');
    setDonWebsiteUrl(dc?.website_url || '');
    setDonCoverImage(dc?.cover_image_url || '');
    setDonCoverPosition(dc?.cover_image_position || 'center top');
    setDonSocialShare(dc?.social_share_text || '');
    setDonListed(link.listed !== false);
    setShowCreate(true);
  };

  const handleUpdateDonationLink = async () => {
    if (!editingLink || !donName.trim()) return;
    setCreating(true);
    try {
      const suggestedAmounts = donSuggested
        .split(',')
        .map(s => Math.round(parseFloat(s.trim()) * 100))
        .filter(n => !isNaN(n) && n > 0);

      await api.updatePaymentLink(editingLink.id, {
        name: donName.trim(),
        listed: donListed,
        donation_config: {
          mission: donMission.trim() || undefined,
          thank_you: donThankYou.trim() || undefined,
          currency: donCurrency,
          suggested_amounts: suggestedAmounts.length > 0 ? suggestedAmounts : undefined,
          campaign_name: donCampaignName.trim() || undefined,
          campaign_goal: donCampaignGoal ? Math.round(parseFloat(donCampaignGoal) * 100) : undefined,
          contact_email: donContactEmail.trim() || undefined,
          website_url: donWebsiteUrl.trim() || undefined,
          cover_image_url: donCoverImage.trim() || undefined,
          cover_image_position: donCoverPosition || undefined,
          social_share_text: donSocialShare.trim() || undefined,
        },
      });
      showToast(t('updated'));
      setShowCreate(false);
      setEditingLink(null);
      resetDonationForm();
      loadLinks();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : t('updateFailed'), true);
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (link: PaymentLink) => {
    const campaign = link.mode === 'donation';
    if (campaign && link.active && !confirm(t('confirmClose'))) return;
    try {
      await api.updatePaymentLink(link.id, { active: !link.active });
      showToast(t(link.active ? (campaign ? 'closed' : 'deactivated') : (campaign ? 'reopened' : 'activated')));
      loadLinks();
    } catch {
      showToast(t('updateFailed'), true);
    }
  };

  const handleDelete = async (link: PaymentLink) => {
    if (!confirm(t('confirmDelete'))) return;
    try {
      await api.deletePaymentLink(link.id);
      showToast(t('deleted'));
      loadLinks();
    } catch {
      showToast(t('deleteFailed'), true);
    }
  };

  const getLinkUrl = (link: PaymentLink) =>
    link.mode === 'donation'
      ? `${checkoutOrigin}/${locale}/donate/${link.slug}`
      : `${checkoutOrigin}/link/${link.slug}`;

  if (loading) return <div className="empty-state"><Spinner size={20} /></div>;

  const close = () => {
    setShowCreate(false);
    setEditingLink(null);
    resetDonationForm();
  };
  const money = (cents: number, currency: string) => `${currencySymbol(currency)}${(cents / 100).toLocaleString(locale)}`;
  const text = (label: string, value: string, set: (v: string) => void, props: React.InputHTMLAttributes<HTMLInputElement> = {}, help?: string) => (
    <label className="field">
      {label}
      <input type="text" value={value} onChange={e => set(e.target.value)} className="input" {...props} />
      {help && <span>{help}</span>}
    </label>
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>{t('title')}</h1><p>{view === 'donation' ? t('donationIntro') : t('paymentIntro')}</p></div>
        <button type="button" className={showCreate ? 'btn' : 'btn-primary'} onClick={() => (showCreate ? close() : setShowCreate(true))}>
          {showCreate ? tc('cancel') : view === 'donation' ? t('newDonation') : t('newPayment')}
        </button>
      </div>
      <div className="pills">
        {(['payment', 'donation'] as const).map(v => (
          <button key={v} type="button" className="pill" aria-pressed={view === v} onClick={() => { setView(v); close(); }}>{t(`${v}Links`)}</button>
        ))}
      </div>

      {showCreate && view === 'payment' && (allPrices.length === 0 ? (
        <div className="card empty-state">
          <h2>{t('needProduct')}</h2>
          <p>{t('needProductHint')}</p>
          <Link href={tabHref('products')} className="btn-primary">{t('goToProducts')}</Link>
        </div>
      ) : (
        <form className="card stack" onSubmit={e => { e.preventDefault(); void handleCreatePaymentLink(); }}>
          <h2>{t('newPayment')}</h2>
          <label className="field">
            {t('price')}
            <select required value={selectedPriceId} onChange={e => setSelectedPriceId(e.target.value)} className="input">
              <option value="">{t('choosePrice')}</option>
              {allPrices.map(p => <option key={p.priceId} value={p.priceId}>{p.label}</option>)}
            </select>
          </label>
          {text(t('name'), linkName, setLinkName)}
          {text(t('successUrl'), successUrl, setSuccessUrl, { type: 'url', placeholder: 'https://yoursite.com/thanks' }, t('successUrlHelp'))}
          <div><button type="submit" className="btn-primary" disabled={!selectedPriceId || creating}>{creating ? t('creating') : t('create')}</button></div>
        </form>
      ))}

      {showCreate && view === 'donation' && (
        <form className="card stack" onSubmit={e => { e.preventDefault(); void (editingLink ? handleUpdateDonationLink() : handleCreateDonationLink()); }}>
          <h2>{editingLink ? t('editTitle', { name: editingLink.name || t('untitled') }) : t('newDonation')}</h2>
          {text(t('organization'), donName, setDonName, { required: true })}
          <div className="form-row">
            {text(t('suggested'), donSuggested, setDonSuggested, { placeholder: '10, 25, 50, 100' }, t('suggestedHelp', { currency: donCurrency }))}
            <label className="field">
              {t('currency')}
              <select value={donCurrency} onChange={e => setDonCurrency(e.target.value)} className="input" disabled={!!editingLink}>
                {['USD', 'EUR', 'GBP'].map(c => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            {t('mission')}
            <textarea value={donMission} onChange={e => setDonMission(e.target.value)} className="input" rows={2} />
          </label>
          <details open={!!editingLink}>
            <summary>{t('moreOptions')}</summary>
            <div className="stack" style={{ paddingTop: 8 }}>
              {text(t('campaignName'), donCampaignName, setDonCampaignName)}
              {text(t('campaignGoal', { currency: donCurrency }), donCampaignGoal, setDonCampaignGoal, { type: 'number', min: 0 })}
              {text(t('coverImage'), donCoverImage, setDonCoverImage, { type: 'url', placeholder: 'https://' }, t('coverImageHelp'))}
              {donCoverImage.trim() && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={donCoverImage.trim()} alt={t('coverPreview')} referrerPolicy="no-referrer" style={{ width: '100%', height: 140, borderRadius: 8, objectFit: 'cover', objectPosition: donCoverPosition }} />
                  <label className="field">
                    {t('coverFocus')}
                    <select value={donCoverPosition} onChange={e => setDonCoverPosition(e.target.value)} className="input">
                      <option value="center top">{t('top')}</option>
                      <option value="center center">{t('center')}</option>
                      <option value="center bottom">{t('bottom')}</option>
                    </select>
                  </label>
                </>
              )}
              <label className="field">
                {t('thankYou')}
                <textarea value={donThankYou} onChange={e => setDonThankYou(e.target.value)} className="input" rows={2} />
                <span>{t('thankYouHelp')}</span>
              </label>
              {text(t('contactEmail'), donContactEmail, setDonContactEmail, { type: 'email' }, t('contactEmailHelp'))}
              {text(t('website'), donWebsiteUrl, setDonWebsiteUrl, { type: 'url', placeholder: 'https://' })}
              {text(t('share'), donSocialShare, setDonSocialShare, {}, t('shareHelp'))}
              {editingLink && (
                <label className="row-between" style={{ flexWrap: 'nowrap' }}>
                  <span>{t('listed')}<br /><span className="muted">{t('listedHelp')}</span></span>
                  <input type="checkbox" role="switch" className="switch" checked={donListed} onChange={e => setDonListed(e.target.checked)} />
                </label>
              )}
            </div>
          </details>
          <div><button type="submit" className="btn-primary" disabled={!donName.trim() || creating}>{creating ? t('creating') : editingLink ? tc('save') : t('create')}</button></div>
        </form>
      )}

      {filtered.length === 0 ? !showCreate && (
        <div className="card empty-state">
          <h2>{view === 'donation' ? t('noDonations') : t('noPayments')}</h2>
          <p>{view === 'donation' ? t('donationIntro') : t('paymentIntro')}</p>
          <button type="button" className="btn-primary" onClick={() => setShowCreate(true)}>{t('create')}</button>
        </div>
      ) : filtered.map(link => {
        const price = allPrices.find(p => p.priceId === link.price_id);
        const url = getLinkUrl(link);
        const dc = link.donation_config;
        const facts = [
          price?.label,
          dc && (dc.campaign_goal ? t('raisedOf', { raised: money(link.total_raised, dc.currency), goal: money(dc.campaign_goal, dc.currency) }) : link.total_raised > 0 && t('raised', { raised: money(link.total_raised, dc.currency) })),
          link.mode === 'donation' ? t('donations', { count: link.total_confirmed ?? 0 }) : t('invoices', { count: link.total_created }),
          link.mode === 'donation' && link.active && link.listed && t('listedShort'),
          link.success_url && t('redirects', { host: URL.canParse(link.success_url) ? new URL(link.success_url).hostname : link.success_url }),
        ].filter(Boolean);
        return (
          <section key={link.id} className="card card-tight stack-s">
            <div className="row-between">
              <h2 className="row" style={{ gap: 8 }}>{link.name || price?.productName || t('untitled')}<Status status={link.active ? 'active' : link.mode === 'donation' ? 'closed' : 'inactive'} /></h2>
              <div className="row" style={{ gap: 8 }}>
                {link.mode === 'donation' && <button type="button" className="btn btn-small" onClick={() => handleEditDonation(link)}>{tc('edit')}</button>}
                <button type="button" className="btn btn-small" onClick={() => handleToggle(link)}>{link.mode === 'donation' ? t(link.active ? 'close' : 'reopen') : t(link.active ? 'deactivate' : 'activate')}</button>
                <button type="button" className="btn btn-small btn-danger" onClick={() => handleDelete(link)}>{t('delete')}</button>
              </div>
            </div>
            <div className="muted">{facts.join(' · ')}</div>
            <div className="copy-box row-between" style={{ flexWrap: 'nowrap' }}><span style={{ minWidth: 0 }}>{url}</span><CopyButton text={url} label="" /></div>
          </section>
        );
      })}
    </div>
  );
});
