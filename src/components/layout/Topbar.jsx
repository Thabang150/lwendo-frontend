import { LogOut, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../ui/Toast.jsx';

export default function Topbar({ onMenuClick }) {
  const { staff, logout } = useAuth();
  const navigate = useNavigate();
  const notify = useToast();

  async function handleLogout() {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  return (
    <header className="topbar">
      <button
        aria-label="Open navigation menu"
        className="icon-button topbar__menu"
        onClick={onMenuClick}
        type="button"
      >
        <Menu size={21} />
      </button>
      <span className="topbar__context">Procurement operations</span>
      <span className="topbar__workspace">LWENDO <span>WORKSPACE</span></span>
      <div className="topbar__staff">
        <span title={staff?.email}>{staff?.name || 'Staff account'}</span>
        <button className="topbar__logout" onClick={handleLogout} type="button">
          <LogOut aria-hidden="true" size={16} />
          <span>Log out</span>
        </button>
      </div>
    </header>
  );
}
