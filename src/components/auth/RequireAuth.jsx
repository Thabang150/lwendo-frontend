import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingState } from '../ui/States.jsx';

export default function RequireAuth({ children }) {
  const { staff, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingState label="Restoring staff session…" />;
  if (!staff) return <Navigate to="/login" replace state={{ from: location }} />;
  return children || <Outlet />;
}
