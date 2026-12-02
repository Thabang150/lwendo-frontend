import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { getId } from '../../utils/entities.js';
import {
  getChildCategories,
  getTopLevelCategories,
  normalizeCoverageIds,
} from '../../utils/categories.js';

export default function SupplierCategoryCoverageSelector({
  categories,
  value,
  onChange,
}) {
  const roots = getTopLevelCategories(categories);
  const [expanded, setExpanded] = useState(() => new Set(roots.map(getId)));
  const selected = normalizeCoverageIds(value, categories);
  const selectedSet = new Set(selected);

  function toggleParent(parentId, checked) {
    const children = getChildCategories(parentId, categories).map(getId);
    const next = new Set(selected);
    if (checked) {
      children.forEach((id) => next.delete(id));
      next.add(parentId);
    } else {
      next.delete(parentId);
    }
    onChange([...next]);
  }

  function toggleChild(childId, parentId, checked) {
    const next = new Set(selected);
    if (selectedSet.has(parentId)) next.delete(parentId);
    if (checked) next.add(childId);
    else next.delete(childId);
    onChange([...next]);
  }

  function selectAll() {
    onChange(roots.map(getId));
  }

  function clearAll() {
    onChange([]);
  }

  return (
    <div className="coverage-selector">
      <div className="coverage-selector__toolbar">
        <span>Select the categories this supplier covers.</span>
        <div>
          <button className="subtle-link" onClick={selectAll} type="button">Select all categories</button>
          <button className="subtle-link" onClick={clearAll} type="button">Clear all</button>
        </div>
      </div>
      {roots.length ? roots.map((parent) => {
        const parentId = getId(parent);
        const children = getChildCategories(parent, categories);
        const broad = selectedSet.has(parentId);
        const isExpanded = expanded.has(parentId);
        return (
          <section className="coverage-group" key={parentId}>
            <div className="coverage-group__parent">
              <button
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${parent.name}`}
                className="coverage-group__toggle"
                onClick={() => setExpanded((current) => {
                  const next = new Set(current);
                  if (next.has(parentId)) next.delete(parentId);
                  else next.add(parentId);
                  return next;
                })}
                type="button"
              >
                {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              <label className="checkbox-field">
                <input
                  checked={broad}
                  onChange={(event) => toggleParent(parentId, event.target.checked)}
                  type="checkbox"
                />
                <span><strong>{parent.name}</strong><small>Entire category</small></span>
              </label>
            </div>
            {isExpanded && children.length > 0 && (
              <div className="coverage-group__children">
                {children.map((child) => {
                  const childId = getId(child);
                  return (
                    <label className="checkbox-field" key={childId}>
                      <input
                        checked={broad || selectedSet.has(childId)}
                        disabled={broad}
                        onChange={(event) => toggleChild(childId, parentId, event.target.checked)}
                        type="checkbox"
                      />
                      <span>{child.name}{broad && <small> · included in parent coverage</small>}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        );
      }) : <p className="field-hint">No categories are available. You can save the supplier without category coverage.</p>}
      <div className="coverage-selector__summary" aria-live="polite">
        {selected.length} categor{selected.length === 1 ? 'y' : 'ies'} selected
        {selected.length > 0 && (
          <ul>
            {selected.map((id) => {
              const category = categories.find((entry) => getId(entry) === id);
              const parentId = category ? getId(category.parentCategory) : '';
              const parentName = categories.find((entry) => getId(entry) === parentId)?.name;
              return (
                <li key={id}>
                  {category
                    ? parentId
                      ? `${parentName || 'Category'} / ${category.name}`
                      : `${category.name} · entire category`
                    : 'Unavailable category assignment'}
                </li>
              );
            })}
          </ul>
        )}
        <span>Selection applies to categories currently available.</span>
      </div>
    </div>
  );
}
