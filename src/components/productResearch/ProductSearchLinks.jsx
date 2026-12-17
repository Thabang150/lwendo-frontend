import { ArrowUpRight } from 'lucide-react';
import Button from '../ui/Button.jsx';

export default function ProductSearchLinks({ searches = [], onCapture }) {
  if (!searches.length) {
    return (
      <p className="research-preview-empty">
        No search links are available for this catalogue item.
      </p>
    );
  }

  return (
    <div className="research-search-list">
      {searches.map((search, index) => (
        <article className="research-search-entry" key={`${search.query}-${index}`}>
          <strong>{search.query}</strong>
          <div className="detail-actions">
            <a
              className="text-link"
              href={search.googleShoppingUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Google Shopping <ArrowUpRight aria-hidden="true" size={14} />
            </a>
            <a
              className="text-link"
              href={search.googleSearchUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Google Search <ArrowUpRight aria-hidden="true" size={14} />
            </a>
            {onCapture && (
              <Button
                onClick={() => onCapture(search.query)}
                size="small"
                variant="secondary"
              >
                Capture listing
              </Button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
