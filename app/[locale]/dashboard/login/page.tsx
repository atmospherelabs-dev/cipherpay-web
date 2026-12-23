'use client';

import { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useAuth, supportsWebAuthn } from '@/contexts/AuthContext';
import { Link } from '@/i18n/navigation';
import { AuthShell, FormError } from '../components/AuthShell';
import { useTranslations } from 'next-intl';

export default function LoginPage() {
  const t = useTranslations('auth.login');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [showTokenForm, setShowTokenForm] = useState(false);
  const [webauthnSupported, setWebauthnSupported] = useState(false);
  const { login, loginWithPasskey, merchant, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && merchant) {
      router.replace('/dashboard');
    }
  }, [authLoading, merchant, router]);

  useEffect(() => {
    setWebauthnSupported(supportsWebAuthn());
  }, []);

  const handlePasskeyLogin = async () => {
    setPasskeyLoading(true);
    setError('');
    const result = await loginWithPasskey();
    if (result === 'ok') router.push('/dashboard');
    else setError(t(result === 'failed' ? 'passkeyFailed' : 'unavailable'));
    setPasskeyLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.startsWith('cpay_dash_')) {
      setError(t('tokenPrefix'));
      return;
    }

    setLoading(true);
    setError('');

    const result = await login(token);
    if (result === 'ok') router.push('/dashboard');
    else setError(t(result === 'failed' ? 'invalidToken' : 'unavailable'));
    setLoading(false);
  };

  const byToken = !webauthnSupported || showTokenForm;
  return (
    <AuthShell title={t('title')} intro={byToken ? t('description') : t('passkeyIntro')}>
      {byToken ? (
        <form onSubmit={handleSubmit} className="stack">
          <label className="field">
            {t('tokenLabel')}
            <input type="password" autoComplete="current-password" value={token} onChange={e => setToken(e.target.value.trim())} placeholder="cpay_dash_..." className="input mono" autoFocus />
          </label>
          <FormError>{error}</FormError>
          <button type="submit" disabled={loading || !token} className="btn-primary">{loading ? t('submitting') : t('submit')}</button>
          {webauthnSupported && <button type="button" onClick={() => { setShowTokenForm(false); setError(''); }} className="btn">{t('passkeyButton')}</button>}
        </form>
      ) : (
        <div className="stack-s">
          <FormError>{error}</FormError>
          <button type="button" onClick={handlePasskeyLogin} disabled={passkeyLoading} className="btn-primary">{passkeyLoading ? t('passkeyLoading') : t('passkeyButton')}</button>
          <button type="button" onClick={() => { setShowTokenForm(true); setError(''); }} className="btn">{t('useToken')}</button>
        </div>
      )}
      <div className="row-between">
        <span className="muted">{t('noAccount')} <Link href="/dashboard/register" className="link">{t('register')}</Link></span>
        <Link href="/dashboard/recover" className="link">{t('lostToken')}</Link>
      </div>
    </AuthShell>
  );
}
