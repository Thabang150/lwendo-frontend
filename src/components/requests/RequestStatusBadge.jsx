const labels = {
  draft: 'Draft',
  submitted: 'Submitted',
  processing: 'Processing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export default function RequestStatusBadge({ status }) {
  const value = labels[status] ? status : 'unknown';
  return (
    <span className={`status-badge status-badge--${value}`}>
      <span />
      {labels[status] || status || 'Unknown'}
    </span>
  );
}
