import { create } from 'zustand';
import { authAPI } from '../api/services.js';
import { errorMessage } from '../api/client.js';

const saveSession = (set, { token, user }) => {
  localStorage.setItem('token', token);
  set({ user, token, error: null, loading: false });
};

export const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  // 'ready' once we know whether the stored token is valid, so routes don't redirect too early.
  status: localStorage.getItem('token') ? 'checking' : 'ready',
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.login(email, password);
      saveSession(set, data);
      return data.user;
    } catch (err) {
      set({ loading: false, error: err.response?.status === 429 ? 'Too many attempts. Wait a few minutes and try again.' : errorMessage(err) });
      return null;
    }
  },

  register: async (name, email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await authAPI.register(name, email, password);
      saveSession(set, data);
      return data.user;
    } catch (err) {
      set({ loading: false, error: errorMessage(err) });
      return null;
    }
  },

  fetchMe: async () => {
    try {
      const { data } = await authAPI.getMe();
      set({ user: data.user, status: 'ready' });
    } catch {
      localStorage.removeItem('token');
      set({ user: null, token: null, status: 'ready' });
    }
  },

  markFaceRegistered: () => set((s) => ({ user: { ...s.user, faceRegisteredAt: new Date().toISOString() } })),

  clearError: () => set({ error: null }),

  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null });
  },
}));

export const homePath = (user) =>
  user?.role === 'admin' ? '/admin' : user?.faceRegisteredAt ? '/student' : '/student/enroll';
