'use client';

import { memo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Spinner } from '@/components/Spinner';
import type { X402Verification, AgentSession } from '@/lib/api';
import { Status } from '../components/Status';
import { useDates, zec } from '../components/format';

interface X402TabProps {
  x402Verifications: X402Verification[];
  loadingX402: boolean;
  loadX402: () => void;
  sessions: AgentSession[];
  loadingSessions: boolean;
  loadSessions: () => void;
  isTestnet: boolean;
}

const utc = (iso: string) => (iso.endsWith('Z') ? iso : `${iso}Z`);

export const X402Tab = memo(function X402Tab({
  x402Verifications, loadingX402, loadX402, sessions, loadingSessions, loadSessions, isTestnet,
}: X402TabProps) {
  const t = useTranslations('dashboard.x402');
  const tc = useTranslations('dashboard.common');
  const { dateTime } = useDates();
  const [view, setView] = useState<'verifications' | 'sessions'>('verifications');
  const tx = (txid: string) => (
    <a href={`https://${isTestnet ? 'testnet.' : ''}zecblock.com/tx/${txid}`} target="_blank" rel="noopener noreferrer" className="link mono">{txid.slice(0, 10)}…</a>
  );
  const empty = !loadingX402 && !loadingSessions && !x402Verifications.length && !sessions.length;

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>{t('title')}</h1><p>{t('subtitle')}</p></div>
        {!empty && <button type="button" onClick={view === 'verifications' ? loadX402 : loadSessions} className="btn">{tc('refresh')}</button>}
      </div>

      {empty ? (
        <section className="card stack">
          <div><h2>{t('emptyTitle')}</h2><p className="muted">{t('emptyDesc')}</p></div>
          <ul className="muted" style={{ margin: 0, paddingInlineStart: 20 }}>
            {(['emptyUseCase1', 'emptyUseCase2', 'emptyUseCase3'] as const).map(key => <li key={key}>{t(key)}</li>)}
          </ul>
          <div><Link href="/docs/x402" className="btn-primary">{t('emptyGetStarted')}</Link></div>
        </section>
      ) : (
        <>
          <div className="pills">
            <button type="button" className="pill" aria-pressed={view === 'verifications'} onClick={() => setView('verifications')}>{t('verifications')} ({x402Verifications.length})</button>
            <button type="button" className="pill" aria-pressed={view === 'sessions'} onClick={() => setView('sessions')}>{t('sessions')} ({sessions.length})</button>
          </div>
          {(view === 'verifications' ? loadingX402 : loadingSessions) ? <div className="empty-state"><Spinner size={20} /></div>
            : view === 'verifications' ? (
              x402Verifications.length === 0 ? <div className="card empty-state">{t('noVerifications')}</div> : (
                <div className="card table-card">
                  <table className="table">
                    <thead><tr><th className="hide-phone">{t('date')}</th><th>{t('txid')}</th><th className="hide-phone">{t('protocol')}</th><th className="end">{t('amount')}</th><th className="end">{t('status')}</th></tr></thead>
                    <tbody>
                      {x402Verifications.map(v => (
                        <tr key={v.id}>
                          <td className="muted hide-phone">{dateTime(utc(v.created_at))}</td>
                          <td>{tx(v.txid)}<div className="only-phone">{dateTime(utc(v.created_at))}</div></td>
                          <td className="hide-phone">{v.protocol || 'x402'}</td>
                          <td className="mono end">{v.amount_zec != null ? v.amount_zec.toFixed(8) : '—'}</td>
                          <td className="end"><Status status={v.status} />{v.reason && <div className="muted" style={{ fontSize: 12 }}>{v.reason}</div>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : sessions.length === 0 ? <div className="card empty-state">{t('noSessions')}</div> : (
              <div className="stack-s">
                {sessions.map(s => {
                  const used = s.balance_zatoshis > 0 ? Math.round(((s.balance_zatoshis - s.balance_remaining) / s.balance_zatoshis) * 100) : 0;
                  return (
                    <section key={s.id} className="card card-tight stack-s">
                      <div className="row-between"><span className="mono">{zec(s.balance_zatoshis)}</span><Status status={s.status} /></div>
                      <div className="bar-track" role="img" aria-label={`${used}%`}><div style={{ width: `${used}%` }} /></div>
                      <dl className="details">
                        <dt>{t('used')}</dt><dd className="mono">{zec(s.balance_used)} ({used}%)</dd>
                        <dt>{t('remaining')}</dt><dd className="mono">{zec(s.balance_remaining)}</dd>
                        <dt>{t('requests')}</dt><dd>{s.requests_made}</dd>
                        <dt>{t('deposit')}</dt><dd>{tx(s.deposit_txid)} · <span className="muted">{dateTime(utc(s.created_at))}</span></dd>
                        {s.refund && s.refund.amount_zatoshis > 0 && <><dt>{t('refundPending')}</dt><dd className="mono">{zec(s.refund.amount_zatoshis)}<br />{s.refund.address}</dd></>}
                      </dl>
                    </section>
                  );
                })}
              </div>
            )}
        </>
      )}
    </div>
  );
});
