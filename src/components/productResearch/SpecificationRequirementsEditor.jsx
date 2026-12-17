import { Plus, Trash2 } from 'lucide-react';
import { formatSourceValue } from '../../utils/productResearch.js';

const requirementTypes = [
  'text',
  'number',
  'dimension',
  'range',
  'boolean',
  'categorical',
  'compound',
];
const componentTypes = ['text', 'number', 'range', 'boolean', 'categorical'];
const extractionStatuses = ['pending', 'extracted', 'requiring_review'];

function typedInputValue(value, type) {
  if (value === undefined || value === null) return '';
  if (type === 'categorical' && Array.isArray(value)) return JSON.stringify(value);
  if (type === 'range' || (typeof value === 'object' && !Array.isArray(value))) {
    return JSON.stringify(value);
  }
  return String(value);
}

function parseTypedInput(value, type) {
  if (value === '') return undefined;
  if (type === 'number') return value;
  if (type === 'boolean') return value === 'true';
  if (type === 'range' || (type === 'categorical' && value.trim().startsWith('['))) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function updateRange(range, field, value) {
  const updated = { ...(range || {}) };
  if (field.endsWith('Inclusive')) updated[field] = value;
  else if (value === '') delete updated[field];
  else updated[field] = value;
  return updated;
}

export default function SpecificationRequirementsEditor({
  requirements,
  sourceCells = [],
  onChange,
  includeSourceColumnNumber = true,
  sourceContext,
  allowManualRequirements = false,
}) {
  const usedCells = new Set(
    requirements.map((requirement) => requirement.sourceReference?.cellRange)
      .filter(Boolean),
  );
  const availableCells = sourceCells.filter((cell) => !usedCells.has(cell.cellRange));

  function updateRequirement(index, changes) {
    onChange(requirements.map((requirement, currentIndex) =>
      currentIndex === index
        ? { ...requirement, ...changes }
        : requirement,
    ));
  }

  function updateComponent(requirementIndex, componentIndex, changes) {
    const requirement = requirements[requirementIndex];
    const components = (requirement.components || []).map((component, index) =>
      index === componentIndex
        ? { ...component, ...changes }
        : component,
    );
    updateRequirement(requirementIndex, { components });
  }

  function addRequirement(event) {
    const columnNumber = Number(event.target.value);
    event.target.value = '';
    const sourceCell = sourceCells.find((cell) => cell.columnNumber === columnNumber);
    if (!sourceCell) return;
    onChange([
      ...requirements,
      {
        ...(includeSourceColumnNumber
          ? { sourceColumnNumber: sourceCell.columnNumber }
          : {
            originalSourceText: formatSourceValue(sourceCell.value),
            originalSourceValue: sourceCell.value,
            ...(sourceContext
              ? {
                sourceReference: {
                  ...sourceContext,
                  cellRange: sourceCell.cellRange,
                  sourceExcerpt: formatSourceValue(sourceCell.value),
                },
              }
              : {}),
          }),
        name: sourceCell.header || `Column ${sourceCell.columnNumber}`,
        type: 'text',
        structuredValue: formatSourceValue(sourceCell.value),
        components: [],
        isMandatory: null,
        extractionStatus: 'requiring_review',
      },
    ]);
  }

  function addManualRequirement() {
    onChange([
      ...requirements,
      {
        name: '',
        type: 'text',
        structuredValue: '',
        components: [],
        isMandatory: null,
        extractionStatus: 'requiring_review',
        ...(includeSourceColumnNumber
          ? {}
          : {
            originalSourceText: '',
            originalSourceValue: undefined,
            ...(sourceContext
              ? { sourceReference: { ...sourceContext, sourceExcerpt: '' } }
              : {}),
          }),
      },
    ]);
  }

  return (
    <div className="research-spec-editor">
      {requirements.map((requirement, index) => {
        const status = requirement.extractionStatus || 'pending';
        const source = requirement.sourceReference;
        const selectedSourceCell = sourceCells.find(
          (cell) => cell.columnNumber === requirement.sourceColumnNumber,
        );
        return (
          <section className="research-spec-card" key={requirement._id || `new-${index}`}>
            <div className="research-spec-card__heading">
              <span className="research-spec-card__number">{index + 1}</span>
              <strong>{requirement.name || 'Unnamed specification'}</strong>
              <button
                aria-label={`Remove ${requirement.name || 'specification'}`}
                className="icon-button icon-button--quiet research-spec-card__remove"
                onClick={() => onChange(requirements.filter((_, itemIndex) => itemIndex !== index))}
                type="button"
              >
                <Trash2 size={15} />
              </button>
            </div>

            <div className="research-spec-card__fields">
              <label className="field">
                <span>Specification name</span>
                <input
                  onChange={(event) => updateRequirement(index, { name: event.target.value })}
                  value={requirement.name || ''}
                />
              </label>
              <label className="field">
                <span>Type</span>
                <select
                  onChange={(event) => updateRequirement(index, {
                    type: event.target.value,
                    structuredValue: undefined,
                    components: [],
                  })}
                  value={requirement.type}
                >
                  {requirementTypes.map((type) => (
                    <option key={type} value={type}>{formatType(type)}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Requirement</span>
                <select
                  onChange={(event) => updateRequirement(index, {
                    isMandatory: event.target.value === ''
                      ? null
                      : event.target.value === 'mandatory',
                  })}
                  value={requirement.isMandatory === true
                    ? 'mandatory'
                    : requirement.isMandatory === false
                      ? 'optional'
                      : ''}
                >
                  <option value="">Choose one</option>
                  <option value="mandatory">Mandatory</option>
                  <option value="optional">Optional</option>
                </select>
                {requirement.isMandatory === null && (
                  <small className="field-hint">
                    Unresolved status is preserved; it cannot count as a verified match.
                  </small>
                )}
              </label>
              <label className="field">
                <span>Extraction status</span>
                <select
                  onChange={(event) =>
                    updateRequirement(index, { extractionStatus: event.target.value })}
                  value={status}
                >
                  {status === 'verified' && (
                    <option disabled value="verified">Verified (editing will require review)</option>
                  )}
                  {extractionStatuses.map((value) => (
                    <option key={value} value={value}>{formatType(value)}</option>
                  ))}
                </select>
              </label>

              {['dimension', 'compound'].includes(requirement.type) ? (
                <div className="research-spec-components field--full">
                  <div className="research-spec-components__heading">
                    <strong>Named components</strong>
                    <button
                      className="subtle-link"
                      onClick={() => updateRequirement(index, {
                        components: [
                          ...(requirement.components || []),
                          { name: '', valueType: 'text', value: '' },
                        ],
                      })}
                      type="button"
                    >
                      <Plus size={13} /> Add component
                    </button>
                  </div>
                  {(requirement.components || []).map((component, componentIndex) => (
                    <div className="research-component-row" key={`component-${componentIndex}`}>
                      <label className="field">
                        <span>Component name</span>
                        <input
                          onChange={(event) => updateComponent(index, componentIndex, {
                            name: event.target.value,
                          })}
                          value={component.name || ''}
                        />
                      </label>
                      <label className="field">
                        <span>Type</span>
                        <select
                          onChange={(event) => updateComponent(index, componentIndex, {
                            valueType: event.target.value,
                            value: undefined,
                          })}
                          value={component.valueType || 'text'}
                        >
                          {componentTypes.map((type) => (
                            <option key={type} value={type}>{formatType(type)}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>Value</span>
                        {component.valueType === 'boolean' ? (
                          <select
                            onChange={(event) => updateComponent(index, componentIndex, {
                              value: event.target.value === ''
                                ? undefined
                                : event.target.value === 'true',
                            })}
                            value={component.value === true
                              ? 'true'
                              : component.value === false
                                ? 'false'
                                : ''}
                          >
                            <option value="">Choose</option>
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                          </select>
                        ) : (
                          <input
                            inputMode={component.valueType === 'number' ? 'decimal' : undefined}
                            onChange={(event) => updateComponent(index, componentIndex, {
                              value: parseTypedInput(event.target.value, component.valueType),
                            })}
                            placeholder={component.valueType === 'range' ? '{"minimum":10,"maximum":20}' : ''}
                            value={typedInputValue(component.value, component.valueType)}
                          />
                        )}
                      </label>
                      <label className="field">
                        <span>Unit <small className="optional-label">Optional</small></span>
                        <input
                          onChange={(event) => updateComponent(index, componentIndex, {
                            unit: event.target.value || undefined,
                          })}
                          value={component.unit || ''}
                        />
                      </label>
                      <button
                        aria-label={`Remove ${component.name || 'component'}`}
                        className="icon-button icon-button--quiet"
                        onClick={() => updateRequirement(index, {
                          components: requirement.components.filter(
                            (_, itemIndex) => itemIndex !== componentIndex,
                          ),
                        })}
                        type="button"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                  {!requirement.components?.length && (
                    <p className="field-hint">Add separately named components; dimensions require numeric values and units.</p>
                  )}
                </div>
              ) : requirement.type === 'range' ? (
                <div className="research-spec-range field--full">
                  <label className="field">
                    <span>Minimum</span>
                    <input
                      inputMode="decimal"
                      onChange={(event) => updateRequirement(index, {
                        structuredValue: updateRange(
                          requirement.structuredValue,
                          'minimum',
                          event.target.value,
                        ),
                      })}
                      value={requirement.structuredValue?.minimum ?? ''}
                    />
                  </label>
                  <label className="field">
                    <span>Maximum</span>
                    <input
                      inputMode="decimal"
                      onChange={(event) => updateRequirement(index, {
                        structuredValue: updateRange(
                          requirement.structuredValue,
                          'maximum',
                          event.target.value,
                        ),
                      })}
                      value={requirement.structuredValue?.maximum ?? ''}
                    />
                  </label>
                  <label className="checkbox-field">
                    <input
                      checked={requirement.structuredValue?.minimumInclusive !== false}
                      onChange={(event) => updateRequirement(index, {
                        structuredValue: updateRange(
                          requirement.structuredValue,
                          'minimumInclusive',
                          event.target.checked,
                        ),
                      })}
                      type="checkbox"
                    />
                    Minimum inclusive
                  </label>
                  <label className="checkbox-field">
                    <input
                      checked={requirement.structuredValue?.maximumInclusive !== false}
                      onChange={(event) => updateRequirement(index, {
                        structuredValue: updateRange(
                          requirement.structuredValue,
                          'maximumInclusive',
                          event.target.checked,
                        ),
                      })}
                      type="checkbox"
                    />
                    Maximum inclusive
                  </label>
                </div>
              ) : requirement.type === 'boolean' ? (
                <label className="field field--full">
                  <span>Value</span>
                  <select
                    onChange={(event) => updateRequirement(index, {
                      structuredValue: event.target.value === ''
                        ? undefined
                        : event.target.value === 'true',
                    })}
                    value={requirement.structuredValue === true
                      ? 'true'
                      : requirement.structuredValue === false
                        ? 'false'
                        : ''}
                  >
                    <option value="">Choose</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </label>
              ) : (
                <label className="field field--full">
                  <span>Structured value</span>
                  <input
                    inputMode={requirement.type === 'number' ? 'decimal' : undefined}
                    onChange={(event) => updateRequirement(index, {
                      structuredValue: parseTypedInput(
                        event.target.value,
                        requirement.type,
                      ),
                    })}
                    value={typedInputValue(
                      requirement.structuredValue,
                      requirement.type,
                    )}
                  />
                </label>
              )}

              {!['dimension', 'compound'].includes(requirement.type) && (
                <label className="field field--full">
                  <span>Unit <small className="optional-label">Optional</small></span>
                  <input
                    onChange={(event) => updateRequirement(index, {
                      unit: event.target.value || undefined,
                    })}
                    value={requirement.unit || ''}
                  />
                </label>
              )}

              <div className="research-spec-tolerance field--full">
                <strong>Permitted tolerance <small className="optional-label">Optional</small></strong>
                <div>
                  <label className="field">
                    <span>Absolute</span>
                    <input
                      inputMode="decimal"
                      onChange={(event) => updateTolerance(index, requirement, {
                        absolute: event.target.value,
                      }, updateRequirement)}
                      value={requirement.permittedTolerance?.absolute ?? ''}
                    />
                  </label>
                  <label className="field">
                    <span>Relative %</span>
                    <input
                      inputMode="decimal"
                      onChange={(event) => updateTolerance(index, requirement, {
                        relativePercent: event.target.value,
                      }, updateRequirement)}
                      value={requirement.permittedTolerance?.relativePercent ?? ''}
                    />
                  </label>
                  <label className="field">
                    <span>Unit</span>
                    <input
                      onChange={(event) => updateTolerance(index, requirement, {
                        unit: event.target.value,
                      }, updateRequirement)}
                      value={requirement.permittedTolerance?.unit || ''}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="research-spec-source">
              <span><strong>Original source text</strong>{' '}{requirement.originalSourceText || selectedSourceCell?.value !== undefined
                ? formatSourceValue(requirement.originalSourceText ?? selectedSourceCell.value)
                : 'No source text'}
              </span>
              <span><strong>Original source value</strong>{' '}{formatSourceValue(
                requirement.originalSourceValue ?? selectedSourceCell?.value,
              )}</span>
              <small>
                {source?.worksheet || sourceContext?.worksheet || 'Worksheet'} ·
                {' '}row {source?.rowNumber || sourceContext?.rowNumber || '—'} ·
                {' '}{source?.sourceColumnHeader || selectedSourceCell?.header || ''}
                {source?.sourceColumnNumber
                  ? ` · column ${source.sourceColumnNumber}`
                  : ''}
                {(source?.cellRange || selectedSourceCell?.cellRange) &&
                  ` · ${source?.cellRange || selectedSourceCell.cellRange}`}
                {!source?.sourceColumnNumber && !selectedSourceCell &&
                  ' · added during review; not linked to a source specification column'}
              </small>
            </div>
          </section>
        );
      })}

      {availableCells.length > 0 && (
        <label className="research-add-requirement">
          <span>Add a requirement from an unrepresented source column</span>
          <select defaultValue="" onChange={addRequirement}>
            <option disabled value="">Choose a source column</option>
            {availableCells.map((cell) => (
              <option key={cell.cellRange} value={cell.columnNumber}>
                {cell.header || `Column ${cell.columnNumber}`} · {cell.cellRange}
              </option>
            ))}
          </select>
        </label>
      )}
      {allowManualRequirements && (
        <button className="subtle-link" onClick={addManualRequirement} type="button">
          <Plus size={14} /> Add a specification manually
        </button>
      )}
      {!requirements.length && !availableCells.length && (
        <p className="field-hint">No specification requirements were extracted from this row.</p>
      )}
    </div>
  );
}

function updateTolerance(index, requirement, change, updateRequirement) {
  const tolerance = { ...(requirement.permittedTolerance || {}) };
  for (const [field, raw] of Object.entries(change)) {
    if (field === 'unit') {
      if (raw === '') delete tolerance.unit;
      else tolerance.unit = raw;
    } else if (raw === '') {
      delete tolerance[field];
    } else {
      tolerance[field] = raw;
    }
  }
  updateRequirement(index, {
    permittedTolerance: Object.keys(tolerance).length ? tolerance : undefined,
  });
}

function formatType(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
