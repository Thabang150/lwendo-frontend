import { ArrowUpRight, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, getRequestId } from '../../utils/formatters.js';
import RequestStatusBadge from './RequestStatusBadge.jsx';

export default function RequestTable({ requests }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Request</th>
            <th>Items</th>
            <th>Status</th>
            <th>Created</th>
            <th>Last updated</th>
            <th><span className="sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={getRequestId(request)}>
              <td>
                <div className="request-cell">
                  <span className="request-cell__icon"><FileText size={17} /></span>
                  <span><strong>{request.title || 'Untitled request'}</strong>
                    <small>{request.description || 'No description provided'}</small></span>
                </div>
              </td>
              <td>{request.items?.length || 0}</td>
              <td><RequestStatusBadge status={request.status} /></td>
              <td>{formatDate(request.createdAt)}</td>
              <td>{formatDate(request.updatedAt)}</td>
              <td className="table-action">
                <Link
                  aria-label={`View ${request.title || 'request'}`}
                  className="text-link"
                  to={`/requests/${getRequestId(request)}`}
                >
                  View <ArrowUpRight size={15} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
