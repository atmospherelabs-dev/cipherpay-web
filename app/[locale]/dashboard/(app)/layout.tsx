'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Spinner } from '@/components/Spinner';
import DashboardClient from '../DashboardClient';

/**
 * Signed-in dashboard. The shell lives in the layout so navigation, loaded data and
 * polling survive moving between sections. It picks the section from the URL, so
 * `children` (the page) only validates the path.
 */
export default function DashboardAppLayout({ children }: { children: React.ReactNode }) {
  const { merchant, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !merchant) {
      router.push('/dashboard/login');
    }
  }, [loading, merchant, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size={24} />
      </div>
    );
  }

  if (!merchant) return null;

  return (
    <Suspense>
      {children}
      <DashboardClient merchant={merchant} />
    </Suspense>
  );
}
