import { ArrowRight, ClipboardPlus } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function QuickActions() {
  return (
    <Link className="quick-action" to="/requests?new=1">
      <span className="quick-action__icon"><ClipboardPlus size={19} /></span>
      <span><strong>Create a request</strong><small>Start a new procurement request</small></span>
      <ArrowRight className="quick-action__arrow" size={17} />
    </Link>
  );
}
