'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { api } from '@/lib/api';
import { CopyButton } from '@/components/CopyButton';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Spinner } from '@/components/Spinner';
import { AuthShell, FormError } from '../../components/AuthShell';

function RecoverConfirmInner() {
  const t = useTranslations('recoverConfirm');
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(true);
  const [dashboardToken, setDashboardToken] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [signInFailed, setSignInFailed] = useState(false);
  const initiated = useRef(false);

  useEffect(() => {
    if (initiated.current) return;

    if (!token) {
      setError(t('noToken'));
      setLoading(false);
      return;
    }

    initiated.current = true;

    api.recoverConfirm(token)
      .then((res) => {
        setDashboardToken(res.dashboard_token);
        window.history.replaceState({}, '', window.location.pathname);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : t('recoveryFailed'));
      })
      .finally(() => setLoading(false));
  }, [token, t]);

  if (loading) return <AuthShell title={t('verifying')}><Spinner size={20} /></AuthShell>;
  if (!dashboardToken) {
    return (
      <AuthShell title={t('failedTitle')} intro={error}>
        <p className="muted">{t('expiredDesc')}</p>
        <Link href="/dashboard/recover" className="btn-primary">{t('tryAgain')}</Link>
        <Link href="/dashboard/login" className="btn">{t('login')}</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={t('successTitle')} intro={t('successDesc')}>
      <div className="field">
        <div className="row-between"><strong style={{ color: 'var(--cp-text)' }}>{t('newToken')}</strong><CopyButton text={dashboardToken} /></div>
        <div className="copy-box" style={{ color: 'var(--cp-text)' }}>{dashboardToken}</div>
        <span>{t('oldTokenInvalidated')}</span>
      </div>
      <FormError>{signInFailed && t('signInFailed')}</FormError>
      <button type="button" className="btn-primary" onClick={async () => { if (await login(dashboardToken) === 'ok') router.push('/dashboard'); else setSignInFailed(true); }}>{t('signInWithNew')}</button>
    </AuthShell>
  );
}

export default function RecoverConfirmPage() {
  return (
    <Suspense>
      <RecoverConfirmInner />
    </Suspense>
  );
}
