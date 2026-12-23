import { ToastProvider } from '@/contexts/ToastContext';
import './dashboard.css';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <div className="dash">{children}</div>
    </ToastProvider>
  );
}
