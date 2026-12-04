import { api } from './api.js';

let sessionRequest;

export function getSession() {
  if (!sessionRequest) {
    sessionRequest = api.get('/auth/session').finally(() => {
      sessionRequest = null;
    });
  }
  return sessionRequest;
}

export function getBootstrapStatus() {
  return api.get('/auth/bootstrap-status');
}

export function login(credentials) {
  return api.post('/auth/login', credentials);
}

export function logout() {
  return api.post('/auth/logout', {});
}

export function registerStaff(staff) {
  return api.post('/auth/register', staff);
}

export function registerBootstrapAdmin(staff) {
  return api.post('/auth/register/bootstrap', staff);
}
