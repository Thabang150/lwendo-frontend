import { getId } from '../../utils/entities.js';
import {
  getChildCategories,
  getParentId,
  getTopLevelCategories,
  normalizeCoverageIds,
} from '../../utils/categories.js';

export default function CategoryCoverageSummary({ categoryIds = [], categories = [] }) {
  const selected = new Set(normalizeCoverageIds(categoryIds, categories));
  const roots = getTopLevelCategories(categories);
  const assignedRoots = roots.filter((root) => (
    selected.has(getId(root)) ||
    getChildCategories(root, categories).some((child) => selected.has(getId(child)))
  ));
  const ungrouped = categories.filter((category) => {
    const parentId = getParentId(category);
    return parentId && !categories.some((entry) => getId(entry) === parentId);
  }).filter((category) => selected.has(getId(category)));

  if (selected.size === 0) return <p className="items-empty">No categories assigned.</p>;

  return (
    <div className="coverage-summary">
      {assignedRoots.map((root) => {
        const parentId = getId(root);
        const children = getChildCategories(root, categories);
        const broad = selected.has(parentId);
        const assignedChildren = children.filter((child) => selected.has(getId(child)));
        return (
          <div className="coverage-summary__group" key={parentId}>
            <div className="coverage-summary__heading">
              <strong>{root.name}</strong>
              <span className={`coverage-badge${broad ? ' coverage-badge--broad' : ''}`}>
                {broad ? 'Entire category' : 'Specific coverage'}
              </span>
            </div>
            {broad ? <p>Entire category, including its current subcategories.</p> : (
              <ul>
                {assignedChildren.map((child) => <li key={getId(child)}>{child.name}</li>)}
              </ul>
            )}
          </div>
        );
      })}
      {ungrouped.map((category) => (
        <div className="coverage-summary__group" key={getId(category)}>
          <div className="coverage-summary__heading">
            <strong>{category.name}</strong>
            <span className="coverage-badge">Specific coverage</span>
          </div>
        </div>
      ))}
      {[...selected].some((id) => !categories.some((category) => getId(category) === id)) && (
        <p className="field-hint">Some saved category assignments are no longer available in the category list.</p>
      )}
    </div>
  );
}
