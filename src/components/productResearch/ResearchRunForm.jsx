import { useState } from 'react';
import Button from '../ui/Button.jsx';

const catalogueTypes = [
  { value: 'mechanical_fitter', label: 'Mechanical Fitter' },
  { value: 'millwright', label: 'Millwright' },
];

export default function ResearchRunForm({ onCancel, onSubmit, submitting }) {
  const [name, setName] = useState('');
  const [catalogueType, setCatalogueType] = useState('mechanical_fitter');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Enter a name for this research run.');
      return;
    }
    setError('');
    onSubmit({
      name: name.trim(),
      catalogueType,
      description: description.trim(),
      notes: notes.trim(),
    });
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      {error && <div className="form-error" role="alert">{error}</div>}
      <label className="field">
        <span>Run name <i>*</i></span>
        <input
          autoFocus
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Q3 Mechanical Fitter catalogue"
          required
          value={name}
        />
      </label>
      <label className="field">
        <span>Catalogue</span>
        <select
          onChange={(event) => setCatalogueType(event.target.value)}
          value={catalogueType}
        >
          {catalogueTypes.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Description <small className="optional-label">Optional</small></span>
        <textarea
          maxLength={1000}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What products are being researched?"
          rows="3"
          value={description}
        />
      </label>
      <label className="field">
        <span>Notes <small className="optional-label">Optional</small></span>
        <textarea
          maxLength={2000}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Internal context for this research run"
          rows="2"
          value={notes}
        />
      </label>
      <div className="form-actions">
        <Button onClick={onCancel} variant="secondary">Cancel</Button>
        <Button disabled={submitting} type="submit">
          {submitting ? 'Creating…' : 'Create research run'}
        </Button>
      </div>
    </form>
  );
}
