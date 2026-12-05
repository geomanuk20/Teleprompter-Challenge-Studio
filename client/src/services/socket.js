import { io } from 'socket.io-client';

let socketInstance = null;

export function getStudioSocket() {
  if (!socketInstance) {
    socketInstance = io('/', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}
