'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import styles from './CodeTabs.module.css';

export function CodeTabs({ tabs, label }: { tabs: { label: string; code: string }[]; label: string }) {
  const [active, setActive] = useState(0);
  const id = useId();

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };

  return (
    <div className={styles.panel} dir="ltr">
      <div className={styles.tabs} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((tab, i) => (
          <button key={tab.label} type="button" role="tab" id={`${id}-${i}`} aria-selected={active === i} aria-controls={`${id}-panel`} tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)}>
            {tab.label}
          </button>
        ))}
      </div>
      <pre role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${active}`} tabIndex={0}><code>{tabs[active].code}</code></pre>
    </div>
  );
}
