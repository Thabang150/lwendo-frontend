import { useState } from 'react';
import { getId } from '../../utils/entities.js';
import Button from '../ui/Button.jsx';

export default function CategoryForm({
  category,
  parentCategoryId = null,
  parentCategoryName,
  onSubmit,
  onCancel,
  submitting,
}) {
  const [name, setName] = useState(category?.name || '');
  const [description, setDescription] = useState(category?.description || '');
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }
    setError('');
    const payload = {
      name: name.trim(),
      description: description.trim(),
      parentCategory: category ? getId(category.parentCategory) || null : parentCategoryId,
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
      <div className="field-hint">
        {category
          ? parentCategoryName ? `Subcategory of ${parentCategoryName}.` : 'Top-level category.'
          : parentCategoryName ? `This subcategory will belong to ${parentCategoryName}.` : 'This will be a top-level category.'}
      </div>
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
