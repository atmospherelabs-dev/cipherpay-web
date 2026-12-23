import { useTranslations } from 'next-intl';

const TONE: Record<string, string> = {
  pending: 'pending', invoiced: 'pending', past_due: 'pending', restricted: 'pending',
  detected: 'detected',
  underpaid: 'underpaid',
  confirmed: 'confirmed', active: 'confirmed', paid: 'confirmed', delivered: 'confirmed', verified: 'confirmed', connected: 'confirmed',
  failed: 'failed', rejected: 'failed', suspended: 'failed',
};

/** The one status badge of the dashboard. Statuses without a tone are neutral. */
export function Status({ status }: { status: string }) {
  const t = useTranslations('dashboard.status');
  return (
    <span className={`status-badge status-${TONE[status] ?? 'neutral'}`}>
      {t.has(status) ? t(status) : status.replaceAll('_', ' ')}
    </span>
  );
}
