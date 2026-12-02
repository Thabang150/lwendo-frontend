import {
  BarChart3,
  Boxes,
  ClipboardList,
  FileCheck2,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Package,
  Settings,
  Truck,
  Users,
  UserRound,
  WalletCards,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

const links = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Procurement Requests', to: '/requests', icon: ClipboardList },
  { label: 'Categories', to: '/categories', icon: Boxes },
  { label: 'Products', to: '/products', icon: Package },
  { label: 'Suppliers', to: '/suppliers', icon: Users },
  { label: 'Clients', to: '/clients', icon: UserRound },
  { label: 'Projects', to: '/projects', icon: FolderKanban },
  { label: 'RFQs', to: '/rfqs', icon: FileText },
  { label: 'Quotations', to: '/quotations', icon: FileCheck2 },
  { label: 'Purchase Orders', to: '/purchase-orders', icon: WalletCards },
  { label: 'Deliveries', to: '/deliveries', icon: Truck },
  { label: 'Reports', to: '/reports', icon: BarChart3 },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export default function Sidebar({ onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="brand-mark">L</span>
        <span className="brand-name">lwendo<span>OS</span></span>
      </div>
      <div className="sidebar__workspace">
        <span className="workspace-avatar">L</span>
        <span><strong>Lwendo</strong><small>Procurement workspace</small></span>
      </div>
      <nav aria-label="Main navigation" className="sidebar__nav">
        <span className="sidebar__label">WORKSPACE</span>
        {links.map(({ label, to, icon: Icon }) => (
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
            end={to === '/'}
            key={to}
            onClick={onNavigate}
            to={to}
          >
            <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar__footer">
        <span className="sidebar__footer-dot" />
        <span>Procurement workspace</span>
      </div>
    </aside>
  );
}
