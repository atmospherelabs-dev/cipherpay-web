'use client';

import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import type { Invoice } from '@/lib/api';
import { fiatStr } from '@/lib/currency';
import { paymentHref } from '../routes';
import { Status } from './Status';
import { invoiceKinds, invoiceTitle, isOverpaid, useDates, zec } from './format';

export function PaymentsTable({ invoices, displayCurrency }: { invoices: Invoice[]; displayCurrency: string }) {
  const t = useTranslations('dashboard.invoices');
  const { dateTime } = useDates();
  const router = useRouter();
  return (
    <table className="table">
      <thead>
        <tr>
          <th className="hide-phone">{t('date')}</th>
          <th className="hide-phone">{t('reference')}</th>
          <th>{t('item')}</th>
          <th className="end">{t('amountLabel')}</th>
          <th className="end hide-phone">ZEC</th>
          <th className="end">{t('status')}</th>
        </tr>
      </thead>
      <tbody>
        {invoices.map(inv => (
          <tr key={inv.id} data-link onClick={() => router.push(paymentHref(inv.id))}>
            <td className="muted hide-phone" style={{ whiteSpace: 'nowrap' }}>{dateTime(inv.created_at)}</td>
            <td className="mono hide-phone">{inv.memo_code}</td>
            <td>
              <Link href={paymentHref(inv.id)} onClick={e => e.stopPropagation()}>{invoiceTitle(inv)}</Link>
              {invoiceKinds(inv, t).length > 0 && <span className="muted" style={{ fontSize: 12 }}>{' · '}{invoiceKinds(inv, t).join(' · ')}</span>}
              <div className="only-phone">{dateTime(inv.created_at)}</div>
            </td>
            <td className="mono end">{fiatStr(inv, displayCurrency)}</td>
            <td className="mono muted end hide-phone">{zec(inv.price_zatoshis).replace(' ZEC', '')}</td>
            <td className="end">{inv.status === 'confirmed' && isOverpaid(inv) && <><Status status="overpaid" />{' '}</>}<Status status={inv.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
