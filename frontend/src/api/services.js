import api from './client.js';

export const authAPI = {
  register: (name, email, password) => api.post('/auth/register', { name, email, password }),
  login: (email, password) => api.post('/auth/login', { email, password }),
  getMe: () => api.get('/auth/me'),
  registerFace: (frames) => api.post('/auth/register-face', { frames }),
};

export const userAPI = {
  resetFace: (userId) => api.delete(`/users/${userId}/face`),
};

export const examAPI = {
  list: () => api.get('/exams'),
  getById: (id) => api.get(`/exams/${id}`),
  create: (data) => api.post('/exams', data),
  update: (id, data) => api.put(`/exams/${id}`, data),
  remove: (id) => api.delete(`/exams/${id}`),
};

export const sessionAPI = {
  list: () => api.get('/sessions'),
  getById: (id) => api.get(`/sessions/${id}`),
  start: (examId, frames) => api.post('/sessions/start', { examId, frames }),
  submitAnswer: (sessionId, questionId, answer) =>
    api.post(`/sessions/${sessionId}/submit-answer`, { questionId, answer }),
  complete: (sessionId) => api.post(`/sessions/${sessionId}/complete`),
  updateGrades: (sessionId, data) => api.put(`/sessions/${sessionId}/grades`, data),
};

export const proctoringAPI = {
  verify: (sessionId, frameImage) =>
    api.post('/proctoring/verify', { sessionId, frameImage, hasFocus: document.hasFocus() }),
  event: (sessionId, type) => api.post('/proctoring/event', { sessionId, type }),
  audioViolation: (sessionId, violation) => api.post('/proctoring/audio-violation', { sessionId, violation }),
  getViolations: (sessionId) => api.get(`/proctoring/session/${sessionId}/violations`),
  flag: (sessionId, reason) => api.post(`/proctoring/session/${sessionId}/flag`, { reason }),
};
