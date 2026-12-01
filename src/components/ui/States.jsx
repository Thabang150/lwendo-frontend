import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react';
import Button from './Button.jsx';

export function LoadingState({ label = 'Loading data…' }) {
  return (
    <div aria-live="polite" className="state-card">
      <LoaderCircle className="state-card__spinner" size={23} />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-card state-card--error" role="alert">
      <span className="state-card__icon"><AlertCircle size={21} /></span>
      <div className="state-card__content">
        <strong>We couldn’t load this data</strong>
        <p>{message}</p>
        {onRetry && <Button onClick={onRetry} variant="secondary" size="small">Try again</Button>}
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon"><Inbox size={24} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
