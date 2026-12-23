'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { validateEmail } from '@/lib/validation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AuthShell, FormError } from '../components/AuthShell';

export default function RecoverPage() {
  const t = useTranslations('auth.recover');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const emailErr = validateEmail(email);
    if (emailErr) { setError(emailErr); setLoading(false); return; }

    try {
      await api.recover(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('failed'));
    }
    setLoading(false);
  };

  if (sent) {
    return (
      <AuthShell title={t('sentTitle')} intro={t('sentDesc')}>
        <Link href="/dashboard/login" className="btn">{t('backToLogin')}</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={t('title')} intro={t('description')}>
      <form onSubmit={handleSubmit} className="stack">
        <label className="field">
          {t('emailLabel')}
          <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="input" required autoFocus />
        </label>
        <FormError>{error}</FormError>
        <button type="submit" disabled={loading || !email} className="btn-primary">{loading ? t('submitting') : t('submit')}</button>
      </form>
      <div className="note"><strong>{t('noEmail')}</strong>{t('noEmailDesc')}</div>
      <Link href="/dashboard/login" className="link">{t('backToLoginLink')}</Link>
    </AuthShell>
  );
}
