export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getRequestId(request) {
  return request?._id || request?.id;
}

export function getItemId(item) {
  return item?._id || item?.id;
}
