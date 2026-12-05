/**
 * Real-time Socket.IO Studio Remote Control.
 * Rooms allow a Studio Prompter screen and a Producer Remote (phone/tablet/tab)
 * to stay synchronized on playback, speed, font size, mirror mode, and recording state.
 */
const roomStates = new Map();

const DEFAULT_STATE = {
  isPlaying: false,
  speed: 45, // px/sec
  fontSize: 48,
  mirrorX: false,
  mirrorY: false,
  progress: 0,
  isRecording: false,
  voiceScrollEnabled: false,
  scriptId: '',
  scriptTitle: '',
  language: 'ml',
};

export function registerStudioSocket(io) {
  io.on('connection', (socket) => {
    socket.on('join-studio', ({ roomId = 'STUDIO-1', role = 'prompter' } = {}) => {
      const normalizedRoom = String(roomId).trim().toUpperCase() || 'STUDIO-1';
      socket.join(normalizedRoom);
      socket.data.roomId = normalizedRoom;
      socket.data.role = role;

      if (!roomStates.has(normalizedRoom)) {
        roomStates.set(normalizedRoom, { ...DEFAULT_STATE });
      }

      socket.emit('studio-state', {
        roomId: normalizedRoom,
        state: roomStates.get(normalizedRoom),
        peers: io.sockets.adapter.rooms.get(normalizedRoom)?.size || 1,
      });

      io.to(normalizedRoom).emit('room-peers', {
        roomId: normalizedRoom,
        peers: io.sockets.adapter.rooms.get(normalizedRoom)?.size || 1,
      });
    });

    // Producer remote sends an action command to the studio prompter
    socket.on('remote-command', ({ roomId = 'STUDIO-1', command, payload = {} }) => {
      const normalizedRoom = String(roomId).trim().toUpperCase() || 'STUDIO-1';
      const current = roomStates.get(normalizedRoom) || { ...DEFAULT_STATE };

      const next = { ...current };
      switch (command) {
        case 'TOGGLE_PLAY':
          next.isPlaying = typeof payload.isPlaying === 'boolean' ? payload.isPlaying : !current.isPlaying;
          break;
        case 'SET_SPEED':
          next.speed = Math.max(10, Math.min(180, Number(payload.speed) || current.speed));
          break;
        case 'SET_FONT_SIZE':
          next.fontSize = Math.max(24, Math.min(96, Number(payload.fontSize) || current.fontSize));
          break;
        case 'TOGGLE_MIRROR_X':
          next.mirrorX = !current.mirrorX;
          break;
        case 'TOGGLE_MIRROR_Y':
          next.mirrorY = !current.mirrorY;
          break;
        case 'RESET_SCROLL':
          next.progress = 0;
          next.isPlaying = false;
          break;
        case 'JUMP_PROGRESS':
          next.progress = Math.max(0, Math.min(100, Number(payload.progress) || 0));
          break;
        case 'SELECT_SCRIPT':
          next.scriptId = payload.scriptId || '';
          next.scriptTitle = payload.scriptTitle || '';
          next.language = payload.language || current.language;
          next.progress = 0;
          next.isPlaying = false;
          break;
        case 'TOGGLE_RECORDING':
          next.isRecording =
            typeof payload.isRecording === 'boolean' ? payload.isRecording : !current.isRecording;
          break;
        case 'TOGGLE_VOICE_SCROLL':
          next.voiceScrollEnabled =
            typeof payload.voiceScrollEnabled === 'boolean'
              ? payload.voiceScrollEnabled
              : !current.voiceScrollEnabled;
          break;
        default:
          break;
      }

      roomStates.set(normalizedRoom, next);
      io.to(normalizedRoom).emit('remote-command', { command, payload, state: next });
    });

    // Prompter publishes live telemetry (scroll %, recording state, etc.)
    socket.on('telemetry-update', ({ roomId = 'STUDIO-1', patch = {} }) => {
      const normalizedRoom = String(roomId).trim().toUpperCase() || 'STUDIO-1';
      const current = roomStates.get(normalizedRoom) || { ...DEFAULT_STATE };
      const next = { ...current, ...patch };
      roomStates.set(normalizedRoom, next);
      socket.to(normalizedRoom).emit('studio-state', {
        roomId: normalizedRoom,
        state: next,
        peers: io.sockets.adapter.rooms.get(normalizedRoom)?.size || 1,
      });
    });

    socket.on('disconnect', () => {
      const roomId = socket.data.roomId;
      if (roomId) {
        io.to(roomId).emit('room-peers', {
          roomId,
          peers: io.sockets.adapter.rooms.get(roomId)?.size || 0,
        });
      }
    });
  });
}
