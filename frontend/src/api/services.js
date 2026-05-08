import api from "./client.js";

export const authAPI = {
  register: (name, email, password) =>
    api.post("/auth/register", { name, email, password }),

  login: (email, password) => api.post("/auth/login", { email, password }),

  getMe: () => api.get("/auth/me"),

  registerFace: (faceDescriptor, faceImageUrl) =>
    api.post("/auth/register-face", { faceDescriptor, faceImageUrl }),
};

export const examAPI = {
  list: () => api.get("/exams"),

  getById: (id) => api.get(`/exams/${id}`),

  create: (data) => api.post("/exams", data),

  update: (id, data) => api.put(`/exams/${id}`, data),

  delete: (id) => api.delete(`/exams/${id}`),
};

export const sessionAPI = {
  list: () => api.get("/sessions"),
  getById: (id) => api.get(`/sessions/${id}`),
  start: (examId) => api.post("/sessions/start", { examId }),
  submitAnswer: (sessionId, questionId, answer) =>
    api.post(`/sessions/${sessionId}/submit-answer`, { questionId, answer }),
  complete: (sessionId) => api.post(`/sessions/${sessionId}/complete`),
  updateGrades: (sessionId, gradeData) =>
    api.put(`/sessions/${sessionId}/grades`, gradeData),
};
export const proctoringAPI = {
  verify: (liveDescriptor, headPose, gazeAngle, faceCount, sessionId) =>
    api.post("/proctoring/verify", {
      liveDescriptor,
      headPose,
      gazeAngle,
      faceCount,
      sessionId,
    }),

  verifyIdentity: (liveDescriptor, sessionId) =>
    api.post("/proctoring/verify-identity", { liveDescriptor, sessionId }),

  logTabSwitch: (sessionId) =>
    api.post("/proctoring/tab-switch", { sessionId }),

  getViolations: (sessionId) =>
    api.get(`/proctoring/session/${sessionId}/violations`),

  flagSession: (sessionId, reason) =>
    api.post(`/proctoring/session/${sessionId}/flag`, { reason }),
};

export const userAPI = {
  getProfile: () => api.get("/users/profile"),

  updateProfile: (name, email) => api.put("/users/profile", { name, email }),

  getFaceStatus: () => api.get("/users/face-status"),
};
