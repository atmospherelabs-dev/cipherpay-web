import { redirect } from '@/i18n/navigation';
import { isTab, routeFromSegments, tabHref } from '../../routes';

/** Rendered by the layout. Unknown paths go Home; old `?tab=` links go to that tab. */
export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; path?: string[] }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { locale, path = [] } = await params;
  const { tab } = await searchParams;
  if (path.length === 0 && isTab(tab)) redirect({ href: tabHref(tab), locale });
  if (!routeFromSegments(path)) redirect({ href: '/dashboard', locale });
  return null;
}
