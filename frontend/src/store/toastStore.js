import { create } from 'zustand';

let nextId = 1;

export const useToastStore = create((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// type: 'success' | 'error' | 'info' | 'warning'
export const toast = (type, title, message, duration = 4500) => {
  const id = nextId++;
  useToastStore.setState((s) => ({ toasts: [...s.toasts, { id, type, title, message }].slice(-4) }));
  setTimeout(() => useToastStore.getState().dismiss(id), duration);
};
