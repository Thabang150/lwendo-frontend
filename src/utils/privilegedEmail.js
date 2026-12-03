export function isPrivilegedEmailBlocked(error) {
  return error?.status === 401 || error?.status === 503;
}

export function privilegedEmailMessage(error, action) {
  if (error?.status === 503) {
    return `${action} is unavailable because the backend email secret or provider configuration is not available to the browser.`;
  }
  if (error?.status === 401) {
    return `${action} is blocked: privileged email access requires authenticated backend authorization.`;
  }
  return error?.message || 'The email operation could not be completed.';
}
