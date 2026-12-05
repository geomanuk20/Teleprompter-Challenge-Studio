import { io } from 'socket.io-client';

let socketInstance = null;

const noopSocket = {
  emit() {},
  on() {},
  off() {},
};

export function getStudioSocket() {
  if (socketInstance) return socketInstance;

  const customUrl = import.meta.env.VITE_SOCKET_URL;
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (!customUrl && !isLocal) {
    socketInstance = noopSocket;
    return socketInstance;
  }

  socketInstance = io(customUrl || '/', {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });

  return socketInstance;
}
