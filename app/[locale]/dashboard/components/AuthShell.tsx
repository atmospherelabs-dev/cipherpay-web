import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

/** Frame of the signed-out pages: sign in, register, recover. */
export function AuthShell({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="auth-page">
      <header className="site-header">
        <Link href="/"><Logo size="sm" /></Link>
        <div className="row" style={{ gap: 8 }}><LanguageSwitcher /><ThemeToggle /></div>
      </header>
      <main>
        <div className="card stack">
          <div><h1>{title}</h1>{intro && <p className="muted" style={{ marginTop: 6 }}>{intro}</p>}</div>
          {children}
        </div>
      </main>
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? <p role="alert" style={{ color: 'var(--cp-red)' }}>{children}</p> : null;
}
