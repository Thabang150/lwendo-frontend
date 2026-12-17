import { ApiError, api } from './api.js';

const root = '/product-research';
const id = (value) => encodeURIComponent(value);
const runPath = (runId) => `${root}/runs/${id(runId)}`;
const itemPath = (runId, itemId) =>
  `${runPath(runId)}/items/${id(itemId)}`;
const importPath = (runId, importId) =>
  `${runPath(runId)}/imports/${id(importId)}`;

function withSessionError(request) {
  return request.catch((error) => {
    if (error.status === 401) {
      throw new ApiError(
        'Your staff session has expired. Sign in again to continue.',
        error.status,
        error.data,
        error.responseBodyReceived,
        error.causeName,
        error.diagnostics,
        error.headers,
      );
    }
    throw error;
  });
}

export function getResearchRuns(params = { limit: 100 }) {
  return withSessionError(api.get(`${root}/runs`, params));
}

export const createResearchRun = (payload) =>
  withSessionError(api.post(`${root}/runs`, payload));

export const getResearchRun = (runId) =>
  withSessionError(api.get(runPath(runId)));

export const getResearchCategories = (runId) =>
  withSessionError(api.get(`${runPath(runId)}/categories`));

export const createResearchCategoryJobs = (runId, categoryKeys, retry = false, refresh = false) =>
  withSessionError(api.post(`${runPath(runId)}/research-jobs`, {
    categoryKeys,
    retry,
    refresh,
  }));

export const createResearchItemJob = (runId, itemId) =>
  withSessionError(api.post(`${itemPath(runId, itemId)}/research`, {}));

export const decideResearchRecommendation = (runId, itemId, payload) =>
  withSessionError(api.put(`${itemPath(runId, itemId)}/recommendation`, payload));

export const pauseResearchCategoryJob = (runId, jobId) =>
  withSessionError(api.post(
    `${runPath(runId)}/research-jobs/${id(jobId)}/pause`,
    {},
  ));

export const resumeResearchCategoryJob = (runId, jobId) =>
  withSessionError(api.post(
    `${runPath(runId)}/research-jobs/${id(jobId)}/resume`,
    {},
  ));

export const getResearchItems = (runId) =>
  withSessionError(api.get(`${runPath(runId)}/items`));

export const getResearchItem = (runId, itemId) =>
  withSessionError(api.get(itemPath(runId, itemId)));

export const getResearchItemSearches = (runId, itemId) =>
  withSessionError(api.get(`${itemPath(runId, itemId)}/searches`));

export const getResearchItemSearchAttempts = (runId, itemId, params = { limit: 50 }) =>
  withSessionError(api.get(`${itemPath(runId, itemId)}/search-attempts`, params));

export const getResearchCandidates = (runId, itemId) =>
  withSessionError(api.get(`${itemPath(runId, itemId)}/candidates`));

export const createResearchCandidate = (runId, itemId, payload) =>
  withSessionError(api.post(`${itemPath(runId, itemId)}/candidates`, payload));

export const updateResearchCandidate = (runId, candidateId, payload) =>
  withSessionError(api.patch(
    `${runPath(runId)}/candidates/${id(candidateId)}`,
    payload,
  ));

export const submitCandidateAssessments = (runId, candidateId, payload) =>
  withSessionError(api.put(
    `${runPath(runId)}/candidates/${id(candidateId)}/assessments`,
    payload,
  ));

export const getCandidatePrices = (runId, candidateId) =>
  withSessionError(api.get(`${runPath(runId)}/candidates/${id(candidateId)}/prices`));

export const appendCandidatePrice = (runId, candidateId, payload) =>
  withSessionError(api.post(
    `${runPath(runId)}/candidates/${id(candidateId)}/prices`,
    payload,
  ));

export const deleteResearchItem = (runId, itemId) =>
  withSessionError(api.delete(`${itemPath(runId, itemId)}`));

export const deleteResearchItems = (runId, itemIds) =>
  withSessionError(api.delete(`${runPath(runId)}/items`, { itemIds }));

export const deleteResearchRun = (runId, confirmation) =>
  withSessionError(api.delete(runPath(runId), { confirmation }));

export const getSpecificationRequirements = (runId, itemId) =>
  withSessionError(api.get(`${itemPath(runId, itemId)}/specification-requirements`));

export const updateSpecificationRequirements = (runId, itemId, requirements) =>
  withSessionError(api.put(`${itemPath(runId, itemId)}/specification-requirements`, {
    specificationRequirements: requirements,
  }));

export const verifySpecificationExtraction = (runId, itemId) =>
  withSessionError(api.post(`${itemPath(runId, itemId)}/specification-requirements/verify`, {}));

export const createCatalogueImportPreview = (runId, file, mapping) => {
  const formData = new FormData();
  formData.append('file', file, file.name);
  if (mapping && Object.keys(mapping).length) {
    formData.append('mapping', JSON.stringify(mapping));
  }
  return withSessionError(api.postForm(`${runPath(runId)}/imports`, formData));
};

export const getCatalogueImport = (runId, importId) =>
  withSessionError(api.get(importPath(runId, importId)));

export const updateCatalogueImportRow = (runId, importId, rowKey, payload) =>
  withSessionError(api.patch(
    `${importPath(runId, importId)}/rows/${id(rowKey)}`,
    payload,
  ));

export const confirmCatalogueImport = (runId, importId) =>
  withSessionError(api.post(`${importPath(runId, importId)}/confirm`, {}));
