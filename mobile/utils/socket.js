import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config';

let socket;

export async function getSocket() {
  // create the singleton socket, but DON'T auto-connect
  if (!socket) {
    socket = io(API_BASE_URL, {
      autoConnect: false,
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 500,
    });

    // debug logs
    socket.on('connect', () => console.log('[socket] connected', socket.id));
    socket.on('connect_error', (e) => console.log('[socket] connect_error', e?.message));
    socket.on('disconnect', (reason) => console.log('[socket] disconnect', reason));

    socket.io.on('reconnect_attempt', async () => {
      const t = await AsyncStorage.getItem('token');
      socket.auth = { token: t || '' };
      console.log('[socket] set auth for reconnect_attempt');
    });
  }

  const token = await AsyncStorage.getItem('token');
  socket.auth = { token: token || '' };

  if (!socket.connected) socket.connect();
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}