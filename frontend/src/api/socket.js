import { io } from 'socket.io-client';

// Same origin: nginx (prod) or the Vite proxy (dev) forwards /socket.io to the API.
export const connectSocket = () =>
  io({ path: '/socket.io', auth: { token: localStorage.getItem('token') } });
