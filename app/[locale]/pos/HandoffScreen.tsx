'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

interface HandoffScreenProps {
  onReady: () => void;
  onCancel: () => void;
}

export function HandoffScreen({ onReady, onCancel }: HandoffScreenProps) {
  const t = useTranslations('pos.handoff');
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (countdown <= 0) {
      onReady();
      return;
    }
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, onReady]);

  return (
    <div className="pos-center">
      <div className="pos-panel pos-panel-text">
        <div className="pos-ring" aria-hidden="true">{countdown}</div>
        <h1>{t('title')}</h1>
        <p className="muted">{t('subtitle')}</p>
        <button className="btn-primary pos-big" onClick={onReady}>{t('ready')}</button>
        <button className="btn btn-cancel pos-big" onClick={onCancel}>{t('cancel')}</button>
      </div>
    </div>
  );
}
