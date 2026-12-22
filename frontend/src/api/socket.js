import { io } from 'socket.io-client';

// Same origin by default: nginx (prod) or the Vite proxy (dev) forwards /socket.io to the API.
// VITE_SOCKET_URL points at a separately hosted API (e.g. frontend on Vercel, API on Render).
export const connectSocket = () =>
  io(import.meta.env.VITE_SOCKET_URL || undefined, { path: '/socket.io', auth: { token: localStorage.getItem('token') } });
