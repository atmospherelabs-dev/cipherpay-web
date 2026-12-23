'use client';

import { useState } from 'react';
import { api, type RegisterResponse } from '@/lib/api';
import { validateEmail, validateLength } from '@/lib/validation';
import { CopyButton } from '@/components/CopyButton';
import { Link, useRouter } from '@/i18n/navigation';
import { supportsWebAuthn, useAuth } from '@/contexts/AuthContext';
import { createPasskey } from '@/lib/passkey';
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
    const ufvkLen = validateLength(ufvk, 2000, t('ufvkLabel'));
    if (ufvkLen) { setError(ufvkLen); setLoading(false); return; }
    if (!ufvk.startsWith('uview') && !ufvk.startsWith('uivk')) {
      setError(t('ufvkError'));
      setLoading(false);
      return;
    }
    if (email) {
      const emailErr = validateEmail(email);
      if (emailErr) { setError(`${t('emailLabel')}: ${emailErr}`); setLoading(false); return; }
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
      setError('');
      if (await login(result.dashboard_token) === 'ok') return router.push('/dashboard');
      setError(t('signInFailed'));
      setLoading(false);
    };
    return (
      <AuthShell title={t('successTitle')} intro={t('successDesc')}>
        <Credential label={t('dashTokenLabel')} value={result.dashboard_token} help={t('dashTokenHelp')} />
        <AddPasskey token={result.dashboard_token} />
        <details>
          <summary>{t('developerCredentials')}</summary>
          <div className="stack" style={{ paddingTop: 8 }}>
            <p className="muted">{t('developerCredentialsHelp')}</p>
            <Credential label={t('apiKeyLabel')} value={result.api_key} help={t('apiKeyHelp')} />
            <Credential label={t('webhookSecretLabel')} value={result.webhook_secret} help={t('webhookSecretHelp')} />
          </div>
        </details>
        <FormError>{error}</FormError>
        <button type="button" className="btn-primary" disabled={loading} onClick={enter}>{t('goToDashboard')}</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('title')} intro={t('intro')}>
      <form onSubmit={handleSubmit} className="stack">
        <div className="note"><strong>{t('securityTitle')}</strong>{t('securityDesc')}</div>
        <div>
          <label className="field">
            {t('ufvkLabel')}
            <textarea value={ufvk} onChange={e => setUfvk(e.target.value.trim())} placeholder="uview1... / uivk1..." className="input mono" dir="ltr" rows={3} spellCheck={false} autoComplete="off" required />
            <span>{t('ufvkHelp')}</span>
          </label>
          <details>
            <summary>{t('ufvkWhere')}</summary>
            <p className="muted">{t('ufvkWhereHelp')}</p>
          </details>
        </div>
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

/** Optional: a passkey now saves pasting the token at the next sign-in. */
function AddPasskey({ token }: { token: string }) {
  const t = useTranslations('auth.register');
  const { login } = useAuth();
  const [state, setState] = useState<'idle' | 'working' | 'added' | 'failed'>('idle');

  if (!supportsWebAuthn()) return null;
  const add = async () => {
    setState('working');
    try {
      if (await login(token) !== 'ok') throw new Error('Sign-in failed');
      await api.passkeyReauth({ token });
      await createPasskey();
      setState('added');
    } catch {
      setState('failed');
    }
  };

  return (
    <div className="passkey-offer">
      <div className="grow">
        <strong>{t('passkeyTitle')}</strong>
        <p className="muted" role="status">{t(state === 'added' ? 'passkeyAdded' : state === 'failed' ? 'passkeyFailed' : 'passkeyHelp')}</p>
      </div>
      {state !== 'added' && <button type="button" className="btn" disabled={state === 'working'} onClick={add}>{t(state === 'working' ? 'passkeyWaiting' : 'passkeyAdd')}</button>}
    </div>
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
