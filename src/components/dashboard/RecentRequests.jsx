import { Link } from 'react-router-dom';
import RequestTable from '../requests/RequestTable.jsx';
import { EmptyState } from '../ui/States.jsx';
import Button from '../ui/Button.jsx';

export default function RecentRequests({ requests }) {
  const recent = [...requests]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .slice(0, 5);

  return (
    <section className="panel recent-panel">
      <div className="panel__header">
        <div><h2>Recent requests</h2><p>Your latest procurement activity</p></div>
        {requests.length > 0 && <Link className="panel__link" to="/requests">View all requests <span>→</span></Link>}
      </div>
      {recent.length > 0 ? (
        <RequestTable requests={recent} />
      ) : (
        <EmptyState
          action={<Link to="/requests?new=1"><Button>Create your first request</Button></Link>}
          description="Start by creating a procurement request. Your requests will appear here."
          title="No requests yet"
        />
      )}
    </section>
  );
}
