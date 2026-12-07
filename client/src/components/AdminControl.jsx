import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Maximize2,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../services/api';
import { useSmoothWheelScroll } from '../hooks/useSmoothWheelScroll';
import { getDeviceName, openExternalDisplayWindow } from '../utils/device';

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
  const [speedFullscreen, setSpeedFullscreen] = useState(false);
  const [backHint, setBackHint] = useState(false);
  const [awakeSecondsLeft, setAwakeSecondsLeft] = useState(15 * 60);
  const lastBackClickRef = useRef(0);
  const backHintTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const previewScrollRef = useRef(null);
  const previewPosRef = useRef(0);
  const previewRafRef = useRef(null);
  const previewLastTimeRef = useRef(null);
  const lastAdminVersionRef = useRef(0);

  const activeScript = useMemo(
    () =>
      scripts.find((s) => s._id === (control.scriptId || activeScriptId)) || scripts[0] || null,
    [scripts, control.scriptId, activeScriptId]
  );

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release?.().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const exitSpeedFullscreen = useCallback(() => {
    setSpeedFullscreen(false);
    setBackHint(false);
    lastBackClickRef.current = 0;
    releaseWakeLock();
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [releaseWakeLock]);

  const handleBackPress = useCallback(
    (fromPopstate = false) => {
      const now = Date.now();
      if (now - lastBackClickRef.current < 2500) {
        exitSpeedFullscreen();
        return;
      }
      lastBackClickRef.current = now;
      setBackHint(true);
      if (backHintTimerRef.current) clearTimeout(backHintTimerRef.current);
      backHintTimerRef.current = setTimeout(() => {
        setBackHint(false);
      }, 2500);
      if (fromPopstate) {
        window.history.pushState({ speedFullscreen: true }, '');
      }
    },
    [exitSpeedFullscreen]
  );

  const openSpeedFullscreen = () => {
    setSpeedFullscreen(true);
    setBackHint(false);
    setAwakeSecondsLeft(15 * 60);
    lastBackClickRef.current = 0;
    window.history.pushState({ speedFullscreen: true }, '');
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  useEffect(() => {
    if (!speedFullscreen) return;

    const acquireWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && !wakeLockRef.current) {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
        }
      } catch {
        // Wake Lock API unsupported or blocked
      }
    };
    acquireWakeLock();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        acquireWakeLock();
      }
    };
    const onPopState = () => handleBackPress(true);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('popstate', onPopState);

    const countdown = setInterval(() => {
      setAwakeSecondsLeft((prev) => {
        if (prev <= 1) {
          exitSpeedFullscreen();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(countdown);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('popstate', onPopState);
      releaseWakeLock();
    };
  }, [speedFullscreen, handleBackPress, exitSpeedFullscreen, releaseWakeLock]);

  useEffect(() => {
    let mounted = true;
    const sync = async () => {
      const state = await api.getControlState();
      if (mounted && state) {
        if (typeof state.version === 'number') {
          if (state.version <= lastAdminVersionRef.current) return;
          lastAdminVersionRef.current = state.version;
        }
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

    const deviceName = getDeviceName();
    const sendHeartbeat = () => {
      api.updateControlState({ deviceName, deviceSeenAt: Date.now() });
    };
    sendHeartbeat();
    const heartbeatTimer = setInterval(sendHeartbeat, 5000);

    return () => {
      mounted = false;
      clearInterval(timer);
      clearInterval(heartbeatTimer);
      if (channel) channel.close();
    };
  }, []);

  const sendPatch = async (patch) => {
    const withDevice = { ...patch, deviceName: getDeviceName(), deviceSeenAt: Date.now() };
    setControl((prev) => ({ ...prev, ...withDevice }));
    const res = await api.updateControlState(withDevice);
    if (res?.version) {
      lastAdminVersionRef.current = Math.max(lastAdminVersionRef.current, res.version);
    }
  };

  const handleTogglePlay = () => {
    sendPatch({ isPlaying: !control.isPlaying });
  };

  const handleReset = () => {
    previewPosRef.current = 0;
    if (previewScrollRef.current) previewScrollRef.current.scrollTop = 0;
    sendPatch({
      isPlaying: false,
      progress: 0,
      resetSeq: (control.resetSeq || 0) + 1,
    });
  };

  // Reset preview scroll when script changes or resetSeq increments
  useEffect(() => {
    previewPosRef.current = 0;
    if (previewScrollRef.current) previewScrollRef.current.scrollTop = 0;
  }, [activeScript?._id, control.resetSeq]);

  // Smooth mouse wheel scroll for Admin prompter preview
  useSmoothWheelScroll(previewScrollRef, previewPosRef);

  // Smooth auto-scroll for the Admin Studio Prompter preview
  useEffect(() => {
    if (!control.isPlaying) {
      if (previewRafRef.current) cancelAnimationFrame(previewRafRef.current);
      previewLastTimeRef.current = null;
      return;
    }

    const container = previewScrollRef.current;
    if (!container) return;
    previewPosRef.current = container.scrollTop;

    const step = (timestamp) => {
      if (previewLastTimeRef.current === null) previewLastTimeRef.current = timestamp;
      const dt = (timestamp - previewLastTimeRef.current) / 1000;
      previewLastTimeRef.current = timestamp;

      const maxScroll = Math.max(1, container.scrollHeight - container.clientHeight);
      previewPosRef.current = Math.min(maxScroll, previewPosRef.current + control.speed * dt);
      container.scrollTop = previewPosRef.current;

      if (previewPosRef.current < maxScroll) {
        previewRafRef.current = requestAnimationFrame(step);
      }
    };

    previewRafRef.current = requestAnimationFrame(step);
    return () => {
      if (previewRafRef.current) cancelAnimationFrame(previewRafRef.current);
    };
  }, [control.isPlaying, control.speed]);

  const adminPopoutUrl = `${window.location.origin}/?mode=admin`;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              sendPatch({ scriptId: activeScript?._id || '' });
              openExternalDisplayWindow({
                onBlocked: () => alert('Please allow browser popups to open the External Display.'),
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open External Display
          </button>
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

      {/* Side-by-side Admin Controls + Straight Studio Prompter View */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 lg:col-span-5">
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={handleTogglePlay}
            className={`col-span-2 flex items-center justify-center gap-3 rounded-2xl py-6 text-xl font-bold transition ${
              control.isPlaying
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
            }`}
          >
            {control.isPlaying ? (
              <>
                <Square className="h-6 w-6 fill-current" />
                Stop Scroll
              </>
            ) : (
              <>
                <Play className="h-6 w-6 fill-current" />
                Start Scroll
              </>
            )}
          </button>

          <button
            onClick={handleReset}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-700 bg-zinc-800 py-6 text-base font-semibold text-zinc-100 hover:bg-zinc-700"
          >
            <RotateCcw className="h-5 w-5" />
            Reset
          </button>
        </div>

        {/* Vertical Speed Fader + Text Size */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="flex flex-col items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:col-span-4">
            <div className="flex w-full items-start justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-zinc-400">Scroll Speed</div>
                <div className="mt-0.5 font-mono-studio text-sm font-semibold text-cyan-300">
                  {control.speed} px/s
                </div>
              </div>
              <button
                onClick={openSpeedFullscreen}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
                title="Open Scroll Speed Full Screen"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Full Screen
              </button>
            </div>

            <div className="my-3 flex flex-col items-center gap-3">
              <button
                onClick={() => sendPatch({ speed: Math.min(160, control.speed + 10) })}
                className="rounded-xl bg-zinc-800 p-3 text-zinc-200 hover:bg-zinc-700"
                title="Faster"
              >
                <Plus className="h-5 w-5" />
              </button>
              <input
                type="range"
                min={10}
                max={160}
                value={control.speed}
                onChange={(e) => sendPatch({ speed: Number(e.target.value) })}
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                className="speed-fader h-56 cursor-pointer"
              />
              <button
                onClick={() => sendPatch({ speed: Math.max(10, control.speed - 10) })}
                className="rounded-xl bg-zinc-800 p-3 text-zinc-200 hover:bg-zinc-700"
                title="Slower"
              >
                <Minus className="h-5 w-5" />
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

        {/* Live Studio Prompter Preview */}
        <div className="flex flex-col gap-2 lg:col-span-7">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Studio Prompter Live View {activeScript ? `— ${activeScript.author || activeScript.title}` : ''}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono-studio text-[11px] font-semibold ${
                control.isPlaying
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {control.isPlaying ? 'LIVE SCROLLING' : 'PAUSED'}
            </span>
          </div>

          <div className="relative h-[540px] overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl">
            <div className="pointer-events-none absolute inset-x-0 top-[28%] z-10 flex items-center">
              <div className="h-0.5 w-3 bg-cyan-400" />
              <div className="h-px flex-1 bg-cyan-400/35" />
              <div className="h-0.5 w-3 bg-cyan-400" />
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 bg-gradient-to-b from-black to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-black to-transparent" />

            <div
              ref={previewScrollRef}
              className="studio-scroll h-full overflow-y-auto px-8 py-28 sm:px-10"
            >
              {activeScript ? (
                <div
                  style={{ fontSize: `${Math.max(22, Math.round(control.fontSize * 0.78))}px`, lineHeight: 1.65 }}
                  className="mx-auto max-w-3xl space-y-6 font-medium tracking-wide text-zinc-50 font-malayalam whitespace-pre-wrap"
                >
                  {activeScript.content}
                  <div className="h-48" />
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                  No news script selected. Add a script in News Scripts.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Scroll Speed Fullscreen Overlay (double-back to exit) */}
      {speedFullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-zinc-950 p-6 select-none">
          <div className="flex w-full max-w-md items-center justify-between">
            <button
              onClick={() => handleBackPress(false)}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-zinc-100 active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            <div className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono-studio text-xs font-medium text-emerald-300">
              Screen On · {String(Math.floor(awakeSecondsLeft / 60)).padStart(2, '0')}:
              {String(awakeSecondsLeft % 60).padStart(2, '0')}
            </div>

            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-zinc-400">Scroll Speed</div>
              <div className="font-mono-studio text-2xl font-bold text-cyan-300">
                {control.speed} <span className="text-sm font-normal text-zinc-400">px/s</span>
              </div>
            </div>
          </div>

          {backHint && (
            <div className="rounded-full border border-amber-500/40 bg-amber-500/15 px-4 py-1.5 text-xs font-medium text-amber-300">
              Press Back again to exit
            </div>
          )}

          <div className="flex flex-1 flex-col items-center justify-center gap-5 py-4">
            <button
              onClick={() => sendPatch({ speed: Math.min(160, control.speed + 10) })}
              className="rounded-2xl bg-zinc-800 p-4 text-zinc-100 active:scale-95"
              title="Faster"
            >
              <Plus className="h-7 w-7" />
            </button>

            <input
              type="range"
              min={10}
              max={160}
              value={control.speed}
              onChange={(e) => sendPatch({ speed: Number(e.target.value) })}
              style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              className="speed-fader h-[44vh] min-h-[240px] touch-none cursor-pointer"
            />

            <button
              onClick={() => sendPatch({ speed: Math.max(10, control.speed - 10) })}
              className="rounded-2xl bg-zinc-800 p-4 text-zinc-100 active:scale-95"
              title="Slower"
            >
              <Minus className="h-7 w-7" />
            </button>
          </div>

          <div className="w-full max-w-md">
            <button
              onClick={handleTogglePlay}
              className={`flex w-full items-center justify-center gap-3 rounded-2xl py-5 text-lg font-bold transition ${
                control.isPlaying
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
              }`}
            >
              {control.isPlaying ? (
                <>
                  <Square className="h-6 w-6 fill-current" />
                  Stop Scroll
                </>
              ) : (
                <>
                  <Play className="h-6 w-6 fill-current" />
                  Start Scroll
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
