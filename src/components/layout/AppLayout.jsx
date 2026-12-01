import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

export default function AppLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="app-shell">
      <div className={`sidebar-wrap${mobileNavOpen ? ' sidebar-wrap--open' : ''}`}>
        <Sidebar onNavigate={() => setMobileNavOpen(false)} />
      </div>
      {mobileNavOpen && (
        <button
          aria-label="Close navigation menu"
          className="mobile-scrim"
          onClick={() => setMobileNavOpen(false)}
          type="button"
        />
      )}
      <div className="app-main">
        <Topbar onMenuClick={() => setMobileNavOpen(true)} />
        <main className="main-content" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
