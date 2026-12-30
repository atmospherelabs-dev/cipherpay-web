'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { API_URL } from '@/lib/config';
import { Pad } from './Pad';

interface PinLockProps {
  merchantName: string;
  merchantId?: string;
  /** Locked because a customer left the payment screens. */
  withCustomer: boolean;
  onSuccess: () => void;
  onDashboardAuth?: () => void;
}

const PIN_LENGTH = 4;
const MAX_ATTEMPTS = 3;
const LOCKOUT_MS = 30_000;

export function PinLock({ merchantName, merchantId, withCustomer, onSuccess, onDashboardAuth }: PinLockProps) {
  const t = useTranslations('pos.pin');
  const locale = useLocale();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [verifying, setVerifying] = useState(false);

  const isLocked = Date.now() < lockedUntil;

  const verify = useCallback(async (code: string) => {
    setVerifying(true);
    setError('');
    try {
      const storedMid = merchantId || localStorage.getItem('pos_merchant_id') || undefined;
      const payload: Record<string, string> = { pin: code };
      if (storedMid) payload.merchant_id = storedMid;

      const res = await fetch(`${API_URL}/api/auth/pos-session`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.merchant_id) {
          localStorage.setItem('pos_merchant_id', data.merchant_id);
        }
        onSuccess();
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (body.error === 'pos_pin_not_set') {
        if (onDashboardAuth) { onDashboardAuth(); return; }
        setError('__not_configured__');
      } else if (res.status === 429 || res.status >= 500) {
        // The PIN was not checked. Tills in one shop share the server's limit.
        setError(t(res.status === 429 ? 'busy' : 'networkError'));
      } else {
        const next = attempts + 1;
        setAttempts(next);
        if (next >= MAX_ATTEMPTS) {
          setLockedUntil(Date.now() + LOCKOUT_MS);
          setError(t('locked'));
          setTimeout(() => { setLockedUntil(0); setAttempts(0); }, LOCKOUT_MS);
        } else {
          setError(t('wrong'));
        }
        setShake(true);
        setTimeout(() => setShake(false), 500);
      }
    } catch {
      setError(t('networkError'));
    }
    setPin('');
    setVerifying(false);
  }, [attempts, onDashboardAuth, onSuccess, t]);

  const handleDigit = useCallback((d: string) => {
    if (isLocked || verifying) return;
    setPin(prev => {
      const next = prev + d;
      setError('');
      if (next.length === PIN_LENGTH) {
        verify(next);
      }
      return next.length <= PIN_LENGTH ? next : prev;
    });
  }, [isLocked, verifying, verify]);

  const handleBackspace = useCallback(() => {
    if (isLocked || verifying) return;
    setPin(prev => prev.slice(0, -1));
  }, [isLocked, verifying]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') handleDigit(e.key);
      else if (e.key === 'Backspace') handleBackspace();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleDigit, handleBackspace]);

  return (
    <div className="pos-center">
      <div className="pos-panel pos-panel-text pos-pin">
        <img src="/logo-mark.png" alt="" />
        <div>
          <h1>{merchantName || 'CipherPay POS'}</h1>
          {withCustomer && <p>{t('returnToStaff')}</p>}
          <p className="muted">{t('enterPin')}</p>
        </div>

        <div className={`pos-dots${shake ? ' pos-shake' : ''}`} role="img" aria-label={`${pin.length}/${PIN_LENGTH}`}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => <span key={i} data-on={i < pin.length ? '' : undefined} />)}
        </div>

        <p className="pos-error" role="alert">
          {error === '__not_configured__' ? (
            <>{t('notConfigured')} <a className="link" href={`/${locale}/dashboard/settings/security`} target="_blank" rel="noopener noreferrer">{t('openSettings')}</a></>
          ) : error}
        </p>

        <Pad keys={['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0']} onKey={handleDigit} onBack={handleBackspace} backLabel={t('delete')} disabled={isLocked || verifying} />
      </div>
    </div>
  );
}
