import { useNavigate } from 'react-router-dom';
import { Boxes, ClipboardList, Package, Users, UserCheck, PackageCheck } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader.jsx';
import QuickActions from '../components/dashboard/QuickActions.jsx';
import RecentRequests from '../components/dashboard/RecentRequests.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import Button from '../components/ui/Button.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useResource } from '../hooks/useResource.js';
import { getDashboardOverview } from '../services/dashboardService.js';

const stats = [
  { key: 'totalCategories', label: 'Categories', icon: Boxes, tone: 'blue' },
  { key: 'totalSuppliers', label: 'Suppliers', icon: Users, tone: 'grey' },
  { key: 'activeSuppliers', label: 'Active suppliers', icon: UserCheck, tone: 'green' },
  { key: 'totalProducts', label: 'Products', icon: Package, tone: 'violet' },
  { key: 'activeProducts', label: 'Active products', icon: PackageCheck, tone: 'green' },
  { key: 'totalRequests', label: 'Procurement requests', icon: ClipboardList, tone: 'amber' },
];

export default function Dashboard() {
  const { data, loading, error, refresh } = useResource(getDashboardOverview);
  const navigate = useNavigate();

  if (loading) return <LoadingState label="Loading your procurement overview…" />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;

  return (
    <>
      <PageHeader
        action={<Button onClick={() => navigate('/requests?new=1')}>+ Create request</Button>}
        description="A clear view of your procurement activity."
        title="Dashboard"
      />
      {data.unavailable.length > 0 && (
        <ErrorState
          message={`Some dashboard figures are unavailable: ${data.unavailable.join('; ')}`}
          onRetry={refresh}
        />
      )}
      <section aria-label="Procurement request statistics" className="stats-grid">
        {stats.map(({ key, label, icon, tone }) => (
          <StatCard
            icon={icon}
            key={key}
            label={label}
            tone={tone}
            value={data[key] ?? '—'}
          />
        ))}
      </section>
      <div className="dashboard-lower">
        <RecentRequests requests={data.recentRequests} />
        <aside className="quick-panel">
          <span className="eyebrow">GET STARTED</span>
          <h2>Keep procurement moving</h2>
          <p>Create and manage procurement requests from one place.</p>
          <QuickActions />
        </aside>
      </div>
    </>
  );
}
