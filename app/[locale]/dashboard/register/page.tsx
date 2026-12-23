'use client';

import { useState } from 'react';
import { api, type RegisterResponse } from '@/lib/api';
import { validateEmail, validateLength } from '@/lib/validation';
import { CopyButton } from '@/components/CopyButton';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { AuthShell, FormError } from '../components/AuthShell';
import { useTranslations } from 'next-intl';

export default function RegisterPage() {
  const t = useTranslations('auth.register');
  const { login } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [ufvk, setUfvk] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RegisterResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (name) {
      const nameErr = validateLength(name, 100, t('nameLabel'));
      if (nameErr) { setError(nameErr); setLoading(false); return; }
    }
    const ufvkLen = validateLength(ufvk, 2000, 'UFVK');
    if (ufvkLen) { setError(ufvkLen); setLoading(false); return; }
    if (!ufvk.startsWith('uview') && !ufvk.startsWith('utest') && !ufvk.startsWith('uivk')) {
      setError(t('ufvkError'));
      setLoading(false);
      return;
    }
    if (email) {
      const emailErr = validateEmail(email);
      if (emailErr) { setError(`Email: ${emailErr}`); setLoading(false); return; }
    }

    try {
      const res = await api.register({
        name: name || undefined,
        ufvk,
        email: email || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('registrationFailed'));
    }
    setLoading(false);
  };

  if (result) {
    const enter = async () => {
      setLoading(true);
      router.push(await login(result.dashboard_token) ? '/dashboard' : '/dashboard/login');
    };
    return (
      <AuthShell title={t('successTitle')} intro={t('successDesc')}>
        <Credential label={t('dashTokenLabel')} value={result.dashboard_token} help={t('dashTokenHelp')} />
        <details>
          <summary>{t('developerCredentials')}</summary>
          <div className="stack" style={{ paddingTop: 8 }}>
            <p className="muted">{t('developerCredentialsHelp')}</p>
            <Credential label={t('apiKeyLabel')} value={result.api_key} help={t('apiKeyHelp')} />
            <Credential label={t('webhookSecretLabel')} value={result.webhook_secret} help={t('webhookSecretHelp')} />
          </div>
        </details>
        <button type="button" className="btn-primary" disabled={loading} onClick={enter}>{t('goToDashboard')}</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('title')} intro={t('intro')}>
      <form onSubmit={handleSubmit} className="stack">
        <label className="field">
          {t('ufvkLabel')}
          <textarea value={ufvk} onChange={e => setUfvk(e.target.value.trim())} placeholder="uview1... / uivk1..." className="input mono" rows={3} spellCheck={false} autoComplete="off" required />
          <span>{t('ufvkHelp')}</span>
        </label>
        <div className="note"><strong>{t('securityTitle')}</strong>{t('securityDesc')}</div>
        <label className="field">
          {t('nameLabel')} ({t('nameOptional')})
          <input type="text" value={name} onChange={e => setName(e.target.value)} className="input" />
        </label>
        <label className="field">
          {t('emailLabel')} ({t('nameOptional')})
          <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="input" />
          <span>{t('emailHelp')}</span>
        </label>
        <FormError>{error}</FormError>
        <button type="submit" disabled={loading || !ufvk} className="btn-primary">{loading ? t('submitting') : t('submit')}</button>
      </form>
      <p className="muted">{t('hasAccount')} <Link href="/dashboard/login" className="link">{t('signIn')}</Link></p>
    </AuthShell>
  );
}

function Credential({ label, value, help }: { label: string; value: string; help: string }) {
  return (
    <div className="field">
      <div className="row-between"><strong style={{ color: 'var(--cp-text)' }}>{label}</strong><CopyButton text={value} /></div>
      <div className="copy-box" style={{ color: 'var(--cp-text)' }}>{value}</div>
      <span>{help}</span>
    </div>
  );
}
