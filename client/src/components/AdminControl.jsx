import { useState, useEffect } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  Plus,
  Minus,
  FlipHorizontal,
  FlipVertical,
  Shield,
  ExternalLink,
} from 'lucide-react';
import { api } from '../services/api';

export default function AdminControl({ scripts, activeScriptId, setActiveScriptId }) {
  const [control, setControl] = useState({
    isPlaying: false,
    speed: 45,
    fontSize: 44,
    mirrorX: false,
    mirrorY: false,
    scriptId: activeScriptId || '',
    resetSeq: 0,
    progress: 0,
  });

  useEffect(() => {
    let mounted = true;
    const sync = async () => {
      const state = await api.getControlState();
      if (mounted && state) {
        setControl((prev) => ({ ...prev, ...state }));
      }
    };
    sync();
    const timer = setInterval(sync, 1000);

    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('teleprompter_control');
      channel.onmessage = (e) => {
        if (e.data) setControl((prev) => ({ ...prev, ...e.data }));
      };
    }

    return () => {
      mounted = false;
      clearInterval(timer);
      if (channel) channel.close();
    };
  }, []);

  const sendPatch = async (patch) => {
    const optimistic = { ...control, ...patch };
    setControl(optimistic);
    await api.updateControlState(optimistic);
  };

  const handleTogglePlay = () => {
    sendPatch({ isPlaying: !control.isPlaying });
  };

  const handleStop = () => {
    sendPatch({ isPlaying: false });
  };

  const handleReset = () => {
    sendPatch({
      isPlaying: false,
      progress: 0,
      resetSeq: (control.resetSeq || 0) + 1,
    });
  };

  const adminPopoutUrl = `${window.location.origin}/?mode=admin`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <Shield className="h-4 w-4 text-cyan-400" />
            Admin Teleprompter Control
          </h2>
          <p className="text-xs text-zinc-400">
            Start, stop, reset, and adjust scroll speed for the Studio Prompter.
          </p>
        </div>

        <a
          href={adminPopoutUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open in New Tab
        </a>
      </div>

      {/* Live Status */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
          <div className="text-[11px] uppercase text-zinc-400">Status</div>
          <div
            className={`mt-1 font-mono-studio text-lg font-bold ${
              control.isPlaying ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {control.isPlaying ? 'SCROLLING' : 'STOPPED'}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
          <div className="text-[11px] uppercase text-zinc-400">Progress</div>
          <div className="mt-1 font-mono-studio text-lg font-bold text-cyan-300">
            {control.progress || 0}%
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-center">
          <div className="text-[11px] uppercase text-zinc-400">Speed</div>
          <div className="mt-1 font-mono-studio text-lg font-bold text-zinc-100">
            {control.speed} <span className="text-xs font-normal text-zinc-400">px/s</span>
          </div>
        </div>
      </div>

      {/* Main Scroll & Stop Controls */}
      <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={handleTogglePlay}
            className={`flex items-center justify-center gap-2 rounded-2xl py-5 text-base font-bold transition ${
              control.isPlaying
                ? 'bg-emerald-500 text-zinc-950'
                : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
            }`}
          >
            <Play className="h-5 w-5" />
            {control.isPlaying ? 'Scrolling…' : 'Start Scroll'}
          </button>

          <button
            onClick={handleStop}
            className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 py-5 text-base font-bold text-white transition hover:bg-rose-500"
          >
            <Square className="h-5 w-5 fill-current" />
            Stop
          </button>

          <button
            onClick={handleReset}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800 py-5 text-base font-semibold text-zinc-100 hover:bg-zinc-700"
          >
            <RotateCcw className="h-5 w-5" />
            Reset
          </button>
        </div>

        {/* Vertical Speed Fader + Text Size */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="flex flex-col items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:col-span-4">
            <div className="text-center">
              <div className="text-xs font-medium text-zinc-400">Scroll Speed</div>
              <div className="mt-0.5 font-mono-studio text-sm font-semibold text-cyan-300">
                {control.speed} px/s
              </div>
            </div>

            <div className="my-3 flex flex-col items-center gap-2">
              <button
                onClick={() => sendPatch({ speed: Math.min(160, control.speed + 10) })}
                className="rounded-lg bg-zinc-800 p-2 text-zinc-200 hover:bg-zinc-700"
                title="Faster"
              >
                <Plus className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={10}
                max={160}
                value={control.speed}
                onChange={(e) => sendPatch({ speed: Number(e.target.value) })}
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                className="h-36 w-6 cursor-pointer accent-cyan-400"
              />
              <button
                onClick={() => sendPatch({ speed: Math.max(10, control.speed - 10) })}
                className="rounded-lg bg-zinc-800 p-2 text-zinc-200 hover:bg-zinc-700"
                title="Slower"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 sm:col-span-8">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-zinc-400">
                <span>Text Size</span>
                <span className="font-mono-studio text-zinc-200">{control.fontSize} px</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => sendPatch({ fontSize: Math.max(26, control.fontSize - 4) })}
                  className="rounded-lg bg-zinc-800 p-2 text-zinc-200 hover:bg-zinc-700"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="range"
                  min={26}
                  max={84}
                  value={control.fontSize}
                  onChange={(e) => sendPatch({ fontSize: Number(e.target.value) })}
                  className="flex-1 accent-cyan-400"
                />
                <button
                  onClick={() => sendPatch({ fontSize: Math.min(84, control.fontSize + 4) })}
                  className="rounded-lg bg-zinc-800 p-2 text-zinc-200 hover:bg-zinc-700"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                onClick={() => sendPatch({ mirrorX: !control.mirrorX })}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold ${
                  control.mirrorX
                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-300'
                }`}
              >
                <FlipHorizontal className="h-4 w-4" />
                Mirror X
              </button>
              <button
                onClick={() => sendPatch({ mirrorY: !control.mirrorY })}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold ${
                  control.mirrorY
                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-300'
                }`}
              >
                <FlipVertical className="h-4 w-4" />
                Mirror Y
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Active Script / Anchor</label>
              <select
                value={control.scriptId || activeScriptId || ''}
                onChange={(e) => {
                  const id = e.target.value;
                  setActiveScriptId(id);
                  sendPatch({ scriptId: id, isPlaying: false, progress: 0 });
                }}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 font-malayalam"
              >
                {scripts.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.author || s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
