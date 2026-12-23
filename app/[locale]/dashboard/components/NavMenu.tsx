'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';

export interface NavMenuItem {
  label: string;
  onSelect: () => void;
}

/** A button that opens a list of choices: centred on desktop, a bottom sheet on mobile. */
export function NavMenu({ title, items, className, children }: {
  title: string;
  items: NavMenuItem[];
  className: string;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = useTranslations('dashboard.nav');

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog
        ref={dialog}
        className="dash-menu"
        aria-label={title}
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      >
        <div className="dash-menu-body">
          <div className="dash-menu-head">
            <h2>{title}</h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label={t('close')}>×</button>
          </div>
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              className="dash-menu-item"
              onClick={() => { dialog.current?.close(); item.onSelect(); }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
