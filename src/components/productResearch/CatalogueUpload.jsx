import { useState } from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { createCatalogueImportPreview } from '../../services/productResearchService.js';
import Button from '../ui/Button.jsx';

const maxFileSize = 10 * 1024 * 1024;

function errorMessage(error) {
  if (error.status === 401) {
    return 'Your staff session has expired. Sign in again, then retry the upload.';
  }
  if (error.status === 403) {
    return 'The upload was not authorized. Refresh your staff session and try again.';
  }
  return error.message || 'The catalogue could not be uploaded.';
}

export default function CatalogueUpload({ runId, onUploaded }) {
  const [file, setFile] = useState(null);
  const [mappingText, setMappingText] = useState('');
  const [mappingError, setMappingError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setUploadError('');
    setMappingError('');
    if (!file) {
      setUploadError('Choose a JSON catalogue file to upload.');
      return;
    }
    if (!/\.(json|csv|xlsx)$/i.test(file.name)) {
      setUploadError('Choose a .json file. CSV and .xlsx remain available as legacy formats.');
      return;
    }
    if (file.size > maxFileSize) {
      setUploadError('The selected file exceeds the 10 MiB upload limit.');
      return;
    }

    let mapping;
    const isJsonCatalogue = /\.json$/i.test(file.name);
    if (!isJsonCatalogue && mappingText.trim()) {
      try {
        mapping = JSON.parse(mappingText);
        if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
          throw new Error('Mapping must be a JSON object.');
        }
      } catch (error) {
        setMappingError(error.message || 'Enter valid JSON for the optional column mapping.');
        return;
      }
    }

    setUploading(true);
    try {
      const preview = await createCatalogueImportPreview(runId, file, mapping);
      onUploaded(preview);
    } catch (error) {
      setUploadError(errorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <form className="research-upload" onSubmit={submit}>
      <label className="research-upload__drop">
        <input
          accept=".json,.xlsx,.csv"
          aria-label="Choose catalogue file"
          onChange={(event) => {
            setFile(event.target.files?.[0] || null);
            setUploadError('');
          }}
          type="file"
        />
        <span className="research-upload__icon"><FileSpreadsheet size={22} /></span>
        <strong>{file ? file.name : 'Choose a catalogue file'}</strong>
        <span>JSON catalogue (.json) · up to 10 MiB</span>
        <span className="research-upload__browse">Browse files</span>
      </label>

      <details className="research-upload__mapping">
        <summary>Expected JSON structure</summary>
        <p>
          Upload a top-level JSON array. Each object should contain <code>code</code>,
          <code>name</code>, <code>category</code>, <code>quantity_ratio</code>,
          <code>specifications</code>, <code>image_url</code>, <code>price_zar</code>,
          <code>original_list_no</code>, <code>source_specification</code>, and
          <code> notes</code>.
        </p>
        <pre className="code-input">{`[
  {
    "code": "MW-001",
    "name": "Combination spanner",
    "category": "Hand Tools",
    "quantity_ratio": "2",
    "specifications": ["200mm", "Chrome Vanadium steel"],
    "image_url": null,
    "price_zar": null,
    "original_list_no": 105,
    "source_specification": null,
    "notes": null
  }
]`}</pre>
      </details>

      <details className="research-upload__mapping">
        <summary>Legacy CSV/XLSX column mapping</summary>
        <p>
          Use JSON when headers are ambiguous or differ from common names.
          Select columns by header label or 1-based position.
        </p>
        <label className="field">
          <span>Column mapping JSON</span>
          <textarea
            aria-describedby="research-mapping-hint"
            className="code-input"
            onChange={(event) => {
              setMappingText(event.target.value);
              setMappingError('');
            }}
            placeholder={'{"fields":{"description":"Product details","quantity":"Order Qty","specifications":["Voltage (V)"]}}'}
            rows="4"
            value={mappingText}
          />
        </label>
        <p id="research-mapping-hint" className="field-hint">
          Worksheet-specific mappings use the <code>sheets</code> object and
          override matching global fields.
        </p>
        {mappingError && <p className="form-error" role="alert">{mappingError}</p>}
      </details>

      {uploadError && <p className="form-error" role="alert">{uploadError}</p>}
      <div className="research-upload__actions">
        <span className="field-hint">
          Upload creates a review preview only. No research items are created yet.
        </span>
        <Button disabled={uploading || !file} type="submit">
          <Upload aria-hidden="true" size={16} />
          {uploading ? 'Uploading and parsing…' : 'Upload for review'}
        </Button>
      </div>
      {uploading && (
        <p aria-live="polite" className="research-upload__progress">
          The catalogue is being checked and parsed. Larger catalogues can take a moment.
        </p>
      )}
    </form>
  );
}
