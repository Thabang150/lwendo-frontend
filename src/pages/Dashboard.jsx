import { useNavigate } from 'react-router-dom';
import { Activity, CheckCircle2, ClipboardList, FileEdit, Send } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader.jsx';
import QuickActions from '../components/dashboard/QuickActions.jsx';
import RecentRequests from '../components/dashboard/RecentRequests.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import Button from '../components/ui/Button.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useRequests } from '../hooks/useRequests.js';

const stats = [
  { key: 'all', label: 'Total requests', icon: ClipboardList, tone: 'blue' },
  { key: 'draft', label: 'Draft', icon: FileEdit, tone: 'grey' },
  { key: 'submitted', label: 'Submitted', icon: Send, tone: 'amber' },
  { key: 'processing', label: 'Processing', icon: Activity, tone: 'violet' },
  { key: 'completed', label: 'Completed', icon: CheckCircle2, tone: 'green' },
];

export default function Dashboard() {
  const { requests, loading, error, refresh } = useRequests();
  const navigate = useNavigate();
  const counts = requests.reduce((result, request) => {
    result.all += 1;
    if (Object.hasOwn(result, request.status)) result[request.status] += 1;
    return result;
  }, { all: 0, draft: 0, submitted: 0, processing: 0, completed: 0 });

  if (loading) return <LoadingState label="Loading your procurement overview…" />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;

  return (
    <>
      <PageHeader
        action={<Button onClick={() => navigate('/requests?new=1')}>+ Create request</Button>}
        description="A clear view of your procurement activity."
        title="Dashboard"
      />
      <section aria-label="Procurement request statistics" className="stats-grid">
        {stats.map(({ key, label, icon, tone }) => (
          <StatCard icon={icon} key={key} label={label} tone={tone} value={counts[key]} />
        ))}
      </section>
      <div className="dashboard-lower">
        <RecentRequests requests={requests} />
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
