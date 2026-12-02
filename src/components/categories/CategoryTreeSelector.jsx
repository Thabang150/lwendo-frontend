import { getId } from '../../utils/entities.js';
import {
  getCategoryPath,
  getChildCategories,
  getTopLevelCategories,
} from '../../utils/categories.js';

export default function CategoryTreeSelector({
  categories,
  value,
  onChange,
  label = 'Category',
  placeholder = 'Select a category',
  required = false,
}) {
  const roots = getTopLevelCategories(categories);

  function descendants(parent, seen = new Set()) {
    const parentId = getId(parent);
    if (seen.has(parentId)) return [];
    const nextSeen = new Set(seen).add(parentId);
    return getChildCategories(parentId, categories).flatMap((child) => [
      child,
      ...descendants(child, nextSeen),
    ]);
  }

  return (
    <label className="field">
      <span>{label}{required && <i> *</i>}</span>
      <select
        onChange={(event) => onChange(event.target.value)}
        required={required}
        value={value}
      >
        <option value="">{placeholder}</option>
        {roots.map((root) => (
          <optgroup key={getId(root)} label={root.name}>
            <option value={getId(root)}>
              {root.name}{root.isActive ? '' : ' (inactive)'}
            </option>
            {descendants(root).map((child) => (
              <option key={getId(child)} value={getId(child)}>
                {getCategoryPath(child, categories).map((entry) => entry.name).join(' / ')}
                {child.isActive ? '' : ' (inactive)'}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
