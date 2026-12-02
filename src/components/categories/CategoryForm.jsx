import { useMemo, useState } from 'react';
import Button from '../ui/Button.jsx';

function getDescendantIds(categoryId, categories) {
  const descendants = new Set([categoryId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const category of categories) {
      const parent = typeof category.parentCategory === 'object'
        ? category.parentCategory?._id
        : category.parentCategory;
      if (parent && descendants.has(parent) && !descendants.has(category._id)) {
        descendants.add(category._id);
        changed = true;
      }
    }
  }
  return descendants;
}

export default function CategoryForm({ category, categories, onSubmit, onCancel, submitting }) {
  const [name, setName] = useState(category?.name || '');
  const [description, setDescription] = useState(category?.description || '');
  const [parentCategory, setParentCategory] = useState(
    typeof category?.parentCategory === 'object'
      ? category.parentCategory?._id || ''
      : category?.parentCategory || '',
  );
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [error, setError] = useState('');
  const excludedIds = useMemo(
    () => category ? getDescendantIds(category._id, categories) : new Set(),
    [category, categories],
  );
  const availableParents = categories.filter(
    (entry) => !excludedIds.has(entry._id),
  );

  function submit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }
    if (parentCategory && excludedIds.has(parentCategory)) {
      setError('A category cannot be its own parent or a descendant of itself.');
      return;
    }
    setError('');
    const payload = {
      name: name.trim(),
      description: description.trim(),
      parentCategory: parentCategory || null,
    };
    if (category) payload.isActive = isActive;
    onSubmit(payload);
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <label className="field"><span>Category name <i>*</i></span>
        <input autoFocus maxLength="120" onChange={(event) => setName(event.target.value)} required value={name} />
      </label>
      <label className="field"><span>Description</span>
        <textarea maxLength="1000" onChange={(event) => setDescription(event.target.value)} rows="3" value={description} />
      </label>
      <label className="field"><span>Parent category</span>
        <select onChange={(event) => setParentCategory(event.target.value)} value={parentCategory}>
          <option value="">Top-level category</option>
          {availableParents.map((entry) => (
            <option key={entry._id} value={entry._id}>{entry.name}</option>
          ))}
        </select>
      </label>
      {category && (
        <label className="checkbox-field">
          <input checked={isActive} onChange={(event) => setIsActive(event.target.checked)} type="checkbox" />
          <span>Category is active</span>
        </label>
      )}
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">{submitting ? 'Saving…' : category ? 'Save changes' : 'Create category'}</Button>
      </div>
    </form>
  );
}
