'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '@/lib/api';
import { useToast } from '@/contexts/ToastContext';

interface RefundModalProps {
  invoiceId: string;
  onClose: () => void;
  onRefunded: () => void;
}

export function RefundModal({ invoiceId, onClose, onRefunded }: RefundModalProps) {
  const [txid, setTxid] = useState('');
  const open = useCallback((dialog: HTMLDialogElement | null) => { if (dialog && !dialog.open) dialog.showModal(); }, []);
  const { showToast } = useToast();
  const t = useTranslations('dashboard.refundModal');
  const tc = useTranslations('dashboard.common');

  const confirmRefund = async () => {
    try {
      await api.refundInvoice(invoiceId, txid || undefined);
      onRefunded();
      showToast(t('toastRefunded'));
    } catch { showToast(t('toastFailed'), true); }
    onClose();
  };

  return (
    <dialog ref={open} className="dash-menu" style={{ width: 'min(440px, calc(100vw - 32px))' }} aria-label={t('title')} onClose={onClose}>
      <div className="stack" style={{ padding: 24 }}>
        <h2>{t('title')}</h2>
        <p className="muted">{t('description')}</p>
        <label className="field">
          {t('txidLabel')}
          <input type="text" value={txid} onChange={(e) => setTxid(e.target.value)} placeholder={t('txidPlaceholder')} className="input mono" />
        </label>
        <div className="row actions">
          <button type="button" onClick={onClose} className="btn">{tc('cancel')}</button>
          <button type="button" onClick={confirmRefund} className="btn-primary">{t('confirmRefund')}</button>
        </div>
      </div>
    </dialog>
  );
}
