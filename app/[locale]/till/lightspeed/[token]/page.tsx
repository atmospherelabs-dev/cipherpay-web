import type { Metadata } from 'next';
import { LightspeedTill } from './LightspeedTill';

export const metadata: Metadata = { title: 'CipherPay', robots: { index: false, follow: false } };

/** The gateway page of a Lightspeed Retail (X-Series) payment type. */
export default async function Page({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const one = (name: string) => { const v = query[name]; return Array.isArray(v) ? undefined : v; };
  return <LightspeedTill token={token} origin={one('origin')} amount={one('amount')} />;
}
