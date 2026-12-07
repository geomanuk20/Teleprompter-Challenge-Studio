import { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Radio,
  Plus,
  Minus,
  Video,
  Mic,
  ExternalLink,
} from 'lucide-react';
import { getStudioSocket } from '../services/socket';
import { api } from '../services/api';
import { getDeviceName } from '../utils/device';

export default function StudioRemote({ roomId, setRoomId, scripts }) {
  const [state, setState] = useState({
    isPlaying: false,
    speed: 45,
    fontSize: 44,
    mirrorX: false,
    mirrorY: false,
    progress: 0,
    isRecording: false,
    voiceScrollEnabled: false,
    scriptId: '',
    scriptTitle: '',
  });
  const [peers, setPeers] = useState(1);

  useEffect(() => {
    const socket = getStudioSocket();
    socket.emit('join-studio', { roomId, role: 'remote' });

    const onStudioState = ({ state: nextState, peers: nextPeers }) => {
      if (nextState) setState(nextState);
      if (typeof nextPeers === 'number') setPeers(nextPeers);
    };

    const onRoomPeers = ({ peers: nextPeers }) => setPeers(nextPeers);

    const onRemoteCommand = ({ state: nextState }) => {
      if (nextState) setState(nextState);
    };

    socket.on('studio-state', onStudioState);
    socket.on('room-peers', onRoomPeers);
    socket.on('remote-command', onRemoteCommand);

    const deviceName = getDeviceName();
    const sendHeartbeat = () => {
      api.updateControlState({ deviceName, deviceSeenAt: Date.now() });
    };
    sendHeartbeat();
    const hb = setInterval(sendHeartbeat, 5000);

    return () => {
      clearInterval(hb);
      socket.off('studio-state', onStudioState);
      socket.off('room-peers', onRoomPeers);
      socket.off('remote-command', onRemoteCommand);
    };
  }, [roomId]);

  const sendCommand = (command, payload = {}) => {
    const socket = getStudioSocket();
    socket.emit('remote-command', { roomId, command, payload });

    const patch = {};
    if (command === 'TOGGLE_PLAY') patch.isPlaying = !state.isPlaying;
    else if (command === 'SET_SPEED') patch.speed = Math.max(10, Math.min(180, Number(payload.speed) || state.speed));
    else if (command === 'SET_FONT_SIZE') patch.fontSize = Math.max(24, Math.min(96, Number(payload.fontSize) || state.fontSize));
    else if (command === 'TOGGLE_MIRROR_X') patch.mirrorX = !state.mirrorX;
    else if (command === 'TOGGLE_MIRROR_Y') patch.mirrorY = !state.mirrorY;
    else if (command === 'RESET_SCROLL') {
      patch.isPlaying = false;
      patch.progress = 0;
      patch.resetSeq = Date.now();
    } else if (command === 'SELECT_SCRIPT' && payload.scriptId) {
      patch.scriptId = payload.scriptId;
      patch.isPlaying = false;
      patch.progress = 0;
    }

    if (Object.keys(patch).length > 0) {
      const withDevice = { ...patch, deviceName: getDeviceName(), deviceSeenAt: Date.now() };
      setState((prev) => ({ ...prev, ...withDevice }));
      api.updateControlState(withDevice);
    }
  };

  const remotePopoutUrl = `${window.location.origin}/?mode=remote&room=${encodeURIComponent(roomId)}`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Connection Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <Radio className="h-4 w-4 text-emerald-400 animate-pulse" />
            Socket.IO Studio Remote Control
          </h2>
          <p className="text-xs text-zinc-400">
            Control the Studio Prompter in real time from a producer desk, tablet, or phone.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value.toUpperCase())}
            className="w-28 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono-studio text-xs text-zinc-100"
            title="Studio Room ID"
          />
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
            {peers} peers
          </span>
          <a
            href={remotePopoutUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Pop-out
          </a>
        </div>
      </div>

      {/* Live Telemetry */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
          <div className="text-[11px] uppercase text-zinc-400">Scroll Progress</div>
          <div className="mt-1 font-mono-studio text-2xl font-bold text-cyan-300">
            {state.progress}%
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
          <div className="text-[11px] uppercase text-zinc-400">Speed</div>
          <div className="mt-1 font-mono-studio text-2xl font-bold text-zinc-100">
            {state.speed} <span className="text-xs font-normal text-zinc-400">px/s</span>
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
          <div className="text-[11px] uppercase text-zinc-400">Font Size</div>
          <div className="mt-1 font-mono-studio text-2xl font-bold text-zinc-100">
            {state.fontSize} <span className="text-xs font-normal text-zinc-400">px</span>
          </div>
        </div>
      </div>

      {/* Tactile Transport Controls */}
      <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => sendCommand('TOGGLE_PLAY')}
            className={`flex items-center justify-center gap-2 rounded-2xl py-5 text-base font-bold transition ${
              state.isPlaying
                ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
            }`}
          >
            {state.isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
            {state.isPlaying ? 'PAUSE' : 'PLAY'}
          </button>

          <button
            onClick={() => sendCommand('RESET_SCROLL')}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800 py-5 text-base font-semibold text-zinc-100 hover:bg-zinc-700"
          >
            <RotateCcw className="h-5 w-5" />
            RESET TOP
          </button>
        </div>

        {/* Jump Progress Slider */}
        <div>
          <div className="mb-1 flex justify-between text-xs text-zinc-400">
            <span>Cue / Jump Position</span>
            <span>{state.progress}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={state.progress}
            onChange={(e) => sendCommand('JUMP_PROGRESS', { progress: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>

        {/* Speed & Font Size Stepper */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            <div className="mb-2 text-xs font-medium text-zinc-400">Scroll Speed</div>
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => sendCommand('SET_SPEED', { speed: state.speed - 10 })}
                className="rounded-lg bg-zinc-800 p-2.5 text-zinc-200 hover:bg-zinc-700"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-studio text-sm font-semibold text-cyan-300">
                {state.speed} px/s
              </span>
              <button
                onClick={() => sendCommand('SET_SPEED', { speed: state.speed + 10 })}
                className="rounded-lg bg-zinc-800 p-2.5 text-zinc-200 hover:bg-zinc-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            <div className="mb-2 text-xs font-medium text-zinc-400">Text Size</div>
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => sendCommand('SET_FONT_SIZE', { fontSize: state.fontSize - 4 })}
                className="rounded-lg bg-zinc-800 p-2.5 text-zinc-200 hover:bg-zinc-700"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono-studio text-sm font-semibold text-zinc-100">
                {state.fontSize} px
              </span>
              <button
                onClick={() => sendCommand('SET_FONT_SIZE', { fontSize: state.fontSize + 4 })}
                className="rounded-lg bg-zinc-800 p-2.5 text-zinc-200 hover:bg-zinc-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mirror, Voice & Record Toggles */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            onClick={() => sendCommand('TOGGLE_MIRROR_X')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold ${
              state.mirrorX
                ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300'
            }`}
          >
            <FlipHorizontal className="h-4 w-4" />
            Mirror X
          </button>
          <button
            onClick={() => sendCommand('TOGGLE_MIRROR_Y')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold ${
              state.mirrorY
                ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300'
            }`}
          >
            <FlipVertical className="h-4 w-4" />
            Mirror Y
          </button>
          <button
            onClick={() => sendCommand('TOGGLE_VOICE_SCROLL')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold ${
              state.voiceScrollEnabled
                ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300'
            }`}
          >
            <Mic className="h-4 w-4" />
            Voice
          </button>
          <button
            onClick={() => sendCommand('TOGGLE_RECORDING')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold ${
              state.isRecording
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-zinc-700 bg-zinc-800 text-zinc-300'
            }`}
          >
            <Video className="h-4 w-4" />
            {state.isRecording ? 'Stop Rec' : 'Record'}
          </button>
        </div>

        {/* Script Switcher */}
        <div>
          <label className="block text-xs font-medium text-zinc-400">Switch Active Script</label>
          <select
            value={state.scriptId}
            onChange={(e) => {
              const s = scripts.find((item) => item._id === e.target.value);
              if (s) {
                sendCommand('SELECT_SCRIPT', {
                  scriptId: s._id,
                  scriptTitle: s.title,
                  language: s.language,
                });
              }
            }}
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 font-malayalam"
          >
            <option value="">-- Select Script --</option>
            {scripts.map((s) => (
              <option key={s._id} value={s._id}>
                [{s.language.toUpperCase()}] {s.title}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
