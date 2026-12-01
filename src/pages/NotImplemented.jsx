import { ArrowLeft, Construction } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader.jsx';

const modules = {
  products: 'Products',
  suppliers: 'Suppliers',
  clients: 'Clients',
  projects: 'Projects',
  rfqs: 'RFQs',
  quotations: 'Quotations',
  'purchase-orders': 'Purchase orders',
  deliveries: 'Deliveries',
  reports: 'Reports',
  settings: 'Settings',
};

export default function NotImplemented() {
  const { module } = useParams();
  const title = modules[module] || 'Module';

  return (
    <>
      <PageHeader description="This area will be available in a future release." title={title} />
      <section className="panel coming-soon">
        <span className="coming-soon__icon"><Construction size={25} /></span>
        <h2>{title} are coming soon</h2>
        <p>This module is not available yet. Procurement requests and the dashboard are ready to use.</p>
        <Link className="button button--secondary" to="/"><ArrowLeft size={16} /> Back to dashboard</Link>
      </section>
    </>
  );
}
