import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CopyButton } from '@/components/CopyButton';

/** One setting: what it is on the left, its control on the right (below on a phone). */
export function Setting({ title, help, badge, children }: { title: string; help?: ReactNode; badge?: ReactNode; children?: ReactNode }) {
  return (
    <div className="setting">
      <div>
        <h3 className="row" style={{ gap: 8 }}>{title}{badge}</h3>
        {help && <p className="muted">{help}</p>}
      </div>
      {children && <div className="stack-s">{children}</div>}
    </div>
  );
}

export function SettingGroup({ title, danger, children }: { title: string; danger?: boolean; children: ReactNode }) {
  return (
    <section className={`card settings-group${danger ? ' card-danger' : ''}`}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A secret that is shown only once. */
export function RevealedSecret({ title, value, help }: { title: string; value: string; help?: string }) {
  const t = useTranslations('dashboard.settings');
  return (
    <div className="stack-s" role="status">
      <strong>{title}</strong>
      <div className="copy-box">{value}</div>
      <div><CopyButton text={value} label={t('copyLabel')} /></div>
      {help && <p className="muted">{help}</p>}
    </div>
  );
}
