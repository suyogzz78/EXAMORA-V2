import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { redis } from './config/redis.js';
import { verifyToken } from './utils/jwt.js';
import User from './models/User.js';

let io;

// Live monitoring for admins. The Redis adapter fans events out across API instances.
export const initSocket = async (server, corsOrigin) => {
  const sub = redis.duplicate();
  await sub.connect();
  io = new Server(server, { cors: { origin: corsOrigin, credentials: true }, adapter: createAdapter(redis, sub) });

  io.use(async (socket, next) => {
    try {
      const { id } = verifyToken(socket.handshake.auth?.token);
      const user = await User.findById(id).select('role isActive').lean();
      if (user?.role !== 'admin' || !user.isActive) return next(new Error('Forbidden'));
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', (socket) => socket.join('admins'));
  return io;
};

export const emitToAdmins = (event, payload) => io?.to('admins').emit(event, payload);
