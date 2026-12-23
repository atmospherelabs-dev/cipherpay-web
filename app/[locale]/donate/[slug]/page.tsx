import { cache } from 'react';
import { getTranslations } from 'next-intl/server';
import { serverApiFetch } from '@/lib/server-api';
import type { Metadata } from 'next';
import DonateClient from './DonateClient';
import type { DonationLinkInfo } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.cipherpay.app';

interface PageProps {
  params: Promise<{ slug: string; locale: string }>;
}

/** 'closed' when the merchant turned the campaign off, null when the API did not answer. */
const fetchInfo = cache(async function fetchInfo(slug: string, retries = 2): Promise<DonationLinkInfo | 'closed' | 'missing' | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await serverApiFetch(`/api/payment-links/${encodeURIComponent(slug)}/info`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 410) return 'closed';
      if (res.status === 404) return 'missing';
      if (!res.ok) {
        if (attempt < retries && (res.status >= 500 || res.status === 429)) continue;
        return null;
      }
      return await res.json();
    } catch {
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
      return null;
    }
  }
  return null;
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const info = await fetchInfo(slug);

  if (!info || typeof info === 'string' || info.mode !== 'donation') {
    return { title: 'Donate — CipherPay', description: 'Make a private donation with Zcash' };
  }

  const dc = info.donation_config;
  const campaignName = dc?.campaign_name || info.name || 'Donation';
  const orgName = info.name || 'CipherPay';
  const title = `${campaignName} — ${orgName}`;
  const description = dc?.mission || `Donate privately with Zcash to ${orgName}`;
  const url = `${SITE_URL}/${locale}/donate/${slug}`;

  const meta: Metadata = {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      siteName: 'CipherPay',
      type: 'website',
    },
    twitter: {
      card: dc?.cover_image_url ? 'summary_large_image' : 'summary',
      title,
      description,
    },
  };

  if (dc?.cover_image_url) {
    meta.openGraph!.images = [{ url: dc.cover_image_url, alt: campaignName }];
    meta.twitter!.images = [dc.cover_image_url];
  }

  return meta;
}

async function fetchZecRate(currency: string): Promise<number | null> {
  try {
    const res = await serverApiFetch('/api/rates', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const rates = await res.json();
    const key = `zec_${currency.toLowerCase()}`;
    return rates[key] ?? rates.zec_usd ?? null;
  } catch {
    return null;
  }
}

export default async function DonatePage({ params }: PageProps) {
  const { slug, locale } = await params;

  const info = await fetchInfo(slug);

  if (!info) {
    return <ErrorView status={503} message="The campaign page is temporarily unavailable. Please refresh to try again." />;
  }

  if (info === 'missing') return <ErrorView status={404} message="This campaign does not exist." />;

  if (info === 'closed') {
    const t = await getTranslations({ locale, namespace: 'donate' });
    return <ErrorView title={t('closedTitle')} message={t('closedText')} link={{ href: `/${locale}/campaigns`, label: t('closedLink') }} />;
  }

  if (info.mode !== 'donation') {
    return <ErrorView status={404} message="This is not a donation link" />;
  }

  const currency = info.donation_config?.currency || 'USD';
  const zecRate = await fetchZecRate(currency);

  return <DonateClient info={info} slug={slug} locale={locale} zecRate={zecRate} />;
}

function ErrorView({ status, title: customTitle, message, link }: { status?: number; title?: string; message: string; link?: { href: string; label: string } }) {
  const title = customTitle ??
    (status === 404 ? 'Not found' :
    status === 503 ? 'Temporarily unavailable' :
    'Error');

  const showRefresh = status === 503 || status === 500;

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--cp-bg, #0a0a0f)',
      color: 'var(--cp-text, #e0e0e0)',
      fontFamily: 'var(--font-mono, monospace)',
    }}>
      <div style={{ textAlign: 'center', maxWidth: 400, padding: '0 20px' }}>
        {status && <div style={{ fontSize: 48, fontWeight: 700, opacity: 0.3, marginBottom: 12 }}>
          {status}
        </div>}
        <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
          {title}
        </h1>
        <p style={{ fontSize: 14, opacity: 0.6, lineHeight: 1.5 }}>
          {message}
        </p>
        {link && <a href={link.href} className="btn" style={{ marginTop: 20 }}>{link.label}</a>}
        {showRefresh && (
          <a
            href=""
            style={{
              display: 'inline-block', marginTop: 20,
              padding: '10px 24px', borderRadius: 6,
              background: 'rgba(86, 212, 200, 0.1)',
              border: '1px solid rgba(86, 212, 200, 0.25)',
              color: '#56D4C8', fontSize: 13, fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Try again
          </a>
        )}
      </div>
    </div>
  );
}
