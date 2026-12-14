export function isPrivilegedEmailBlocked(error) {
  return error?.status === 401 || error?.status === 503;
}

export function privilegedEmailMessage(error, action) {
  if (error?.status === 503) {
    const stage = error?.diagnostics?.stage;
    const configuration = error?.diagnostics?.configuration;
    if (configuration) {
      return `${action} is blocked because backend ${configuration} is not configured.`;
    }
    if (stage) {
      return `${action} was stopped by the backend at stage ${stage}. See the browser console for the correlation details.`;
    }
    return `${action} is unavailable because the backend returned a 503 configuration or migration blocker.`;
  }
  if (error?.status === 401) {
    return `${action} is blocked: privileged email access requires authenticated backend authorization.`;
  }
  return error?.message || 'The email operation could not be completed.';
}
