import { Navigate, Route, Routes } from 'react-router-dom';
import RequireAuth from './components/auth/RequireAuth.jsx';
import RequirePermission from './components/auth/RequirePermission.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import { ToastProvider } from './components/ui/Toast.jsx';
import Categories from './pages/Categories.jsx';
import CategoryDetail from './pages/CategoryDetail.jsx';
import Dashboard from './pages/Dashboard.jsx';
import EmailHistory from './pages/EmailHistory.jsx';
import EmailInbox from './pages/EmailInbox.jsx';
import InboundEmailDetail from './pages/InboundEmailDetail.jsx';
import Login from './pages/Login.jsx';
import NotImplemented from './pages/NotImplemented.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import ProductResearchImportReview from './pages/ProductResearchImportReview.jsx';
import ProductResearchItem from './pages/ProductResearchItem.jsx';
import ProductResearchRun from './pages/ProductResearchRun.jsx';
import ProductResearchRuns from './pages/ProductResearchRuns.jsx';
import Products from './pages/Products.jsx';
import RequestDetail from './pages/RequestDetail.jsx';
import Requests from './pages/Requests.jsx';
import RfqDetail from './pages/RfqDetail.jsx';
import Rfqs from './pages/Rfqs.jsx';
import RegisterStaff from './pages/RegisterStaff.jsx';
import SupplierDetail from './pages/SupplierDetail.jsx';
import Suppliers from './pages/Suppliers.jsx';

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register-admin" element={<RegisterStaff bootstrap />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<Dashboard />} />
          <Route path="categories" element={<Categories />} />
          <Route path="categories/:id" element={<CategoryDetail />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductDetail />} />
          <Route path="product-research" element={<ProductResearchRuns />} />
          <Route path="product-research/:runId" element={<ProductResearchRun />} />
          <Route path="product-research/:runId/imports/:importId" element={<ProductResearchImportReview />} />
          <Route path="product-research/:runId/items/:itemId" element={<ProductResearchItem />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="suppliers/:id" element={<SupplierDetail />} />
          <Route path="requests" element={<Requests />} />
          <Route path="requests/:id" element={<RequestDetail />} />
          <Route path="rfqs" element={<RequirePermission permission={['rfq:view', 'rfq:manage']}><Rfqs /></RequirePermission>} />
          <Route path="rfqs/:id" element={<RequirePermission permission={['rfq:view', 'rfq:manage']}><RfqDetail /></RequirePermission>} />
          <Route path="emails/history" element={<RequirePermission permission="inbox:view"><EmailHistory /></RequirePermission>} />
          <Route path="emails/inbox" element={<RequirePermission permission="inbox:view"><EmailInbox /></RequirePermission>} />
          <Route path="emails/inbox/:id" element={<RequirePermission permission="inbox:view"><InboundEmailDetail /></RequirePermission>} />
          <Route path="staff/register" element={<RequirePermission permission="staff:manage"><RegisterStaff /></RequirePermission>} />
          <Route path=":module" element={<NotImplemented />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
