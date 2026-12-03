import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function RequirePermission({ permission, children }) {
  const { hasPermission, staff } = useAuth();
  const permissions = Array.isArray(permission) ? permission : [permission];
  if (!staff) return <Navigate to="/login" replace />;
  if (!permissions.some(hasPermission)) {
    return (
      <section className="panel auth-notice">
        <h1>Access not available</h1>
        <p>Your staff account does not have permission to open this page.</p>
      </section>
    );
  }
  return children;
}
