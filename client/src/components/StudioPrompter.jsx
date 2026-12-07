import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Maximize2,
  Minimize2,
  Type,
  Gauge,
  ExternalLink,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { FullScreen, useFullScreenHandle } from 'react-full-screen';
import { useHotkeys } from 'react-hotkeys-hook';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSmoothWheelScroll } from '../hooks/useSmoothWheelScroll';
import { getStudioSocket } from '../services/socket';
import { api } from '../services/api';

function normalizeWord(w = '') {
  return w
    .normalize('NFC')
    .replace(/[.,!?;:'"“”‘’()—–\-…।|[\]]/g, '')
    .toLowerCase()
    .trim();
}

export default function StudioPrompter({
  scripts,
  candidates,
  activeScriptId,
  setActiveScriptId,
  activeCandidateId,
  setActiveCandidateId,
  roomId,
  isExternalMode = false,
  onEvaluationSaved,
}) {
  const activeScript = useMemo(
    () => scripts.find((s) => s._id === activeScriptId) || scripts[0] || null,
    [scripts, activeScriptId]
  );

  const activeCandidate = useMemo(
    () => candidates.find((c) => c._id === activeCandidateId) || candidates[0] || null,
    [candidates, activeCandidateId]
  );

  // Teleprompter state
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(45); // px per second
  const [fontSize, setFontSize] = useState(44);
  const [lineHeight, setLineHeight] = useState(1.65);
  const [mirrorX, setMirrorX] = useState(false);
  const [mirrorY, setMirrorY] = useState(false);
  const [progress, setProgress] = useState(0);
  const [voiceScrollEnabled, setVoiceScrollEnabled] = useState(false);
  const [speechLang, setSpeechLang] = useState('ml-IN');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [peersCount, setPeersCount] = useState(1);
  const [externalDisplayName, setExternalDisplayName] = useState('');
  const [remoteDeviceName, setRemoteDeviceName] = useState('');

  const prompterBoxRef = useRef(null);
  const stageRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const wordRefs = useRef([]);
  const lastMatchedWordIdxRef = useRef(0);
  const rafRef = useRef(null);
  const lastFrameTimeRef = useRef(null);
  const scrollPosRef = useRef(0);
  const lastControlUpdatedRef = useRef(0);
  const lastControlVersionRef = useRef(0);
  const lastResetSeqRef = useRef(0);
  const extScreenRef = useRef(null);
  const activeScriptIdRef = useRef(activeScriptId);
  activeScriptIdRef.current = activeScriptId;

  // Sync speechLang with activeScript language
  useEffect(() => {
    if (!activeScript) return;
    if (activeScript.language === 'ml') setSpeechLang('ml-IN');
    else if (activeScript.language === 'en') setSpeechLang('en-IN');
    lastMatchedWordIdxRef.current = 0;
    scrollPosRef.current = 0;
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    setProgress(0);
    if (!isExternalMode) setIsPlaying(false);
  }, [activeScript?._id, isExternalMode]);

  // Tokenize script into paragraphs and words with flat indices for Voice Scroll
  const parsedParagraphs = useMemo(() => {
    if (!activeScript?.content) return [];
    let globalIdx = 0;
    return activeScript.content.split(/\n+/).map((para) => {
      const tokens = para.split(/\s+/).filter(Boolean).map((raw) => {
        const isCue = /^\[.*\]$/.test(raw);
        const norm = normalizeWord(raw);
        const idx = globalIdx++;
        return { raw, norm, idx, isCue };
      });
      return tokens;
    });
  }, [activeScript?.content]);

  const flatWords = useMemo(() => parsedParagraphs.flat(), [parsedParagraphs]);

  // Scroll to a specific word index smoothly
  const scrollToWordIndex = useCallback((wordIdx) => {
    const container = scrollContainerRef.current;
    const wordEl = wordRefs.current[wordIdx];
    if (!container || !wordEl) return;

    const containerRect = container.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();
    const eyelineOffset = container.clientHeight * 0.28;
    const targetScrollTop =
      container.scrollTop + (wordRect.top - containerRect.top) - eyelineOffset;

    const clamped = Math.max(0, Math.min(targetScrollTop, container.scrollHeight - container.clientHeight));
    scrollPosRef.current = clamped;
    container.scrollTo({ top: clamped, behavior: 'smooth' });
  }, []);

  // Voice-controlled scrolling & commands
  const handleTranscriptUpdate = useCallback(
    (combined) => {
      if (!voiceScrollEnabled || flatWords.length === 0) return;
      const spokenTokens = combined
        .split(/\s+/)
        .map(normalizeWord)
        .filter(Boolean);
      if (spokenTokens.length === 0) return;

      const lastSpoken = spokenTokens[spokenTokens.length - 1];
      const searchStart = Math.max(0, lastMatchedWordIdxRef.current - 2);
      const searchEnd = Math.min(flatWords.length - 1, lastMatchedWordIdxRef.current + 18);

      for (let i = searchStart; i <= searchEnd; i++) {
        if (flatWords[i].norm && flatWords[i].norm === lastSpoken) {
          lastMatchedWordIdxRef.current = i;
          scrollToWordIndex(i);
          break;
        }
      }
    },
    [voiceScrollEnabled, flatWords, scrollToWordIndex]
  );

  const handleVoiceCommand = useCallback((cmd) => {
    switch (cmd) {
      case 'PLAY':
        setIsPlaying(true);
        break;
      case 'PAUSE':
        setIsPlaying(false);
        break;
      case 'FASTER':
        setSpeed((s) => Math.min(180, s + 15));
        break;
      case 'SLOWER':
        setSpeed((s) => Math.max(10, s - 15));
        break;
      case 'RESET':
        setIsPlaying(false);
        scrollPosRef.current = 0;
        lastMatchedWordIdxRef.current = 0;
        if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
        setProgress(0);
        break;
      default:
        break;
    }
  }, []);

  const {
    isSupported: speechSupported,
    isListening,
    combinedTranscript,
    error: speechError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition({
    onTranscriptUpdate: handleTranscriptUpdate,
    onVoiceCommand: handleVoiceCommand,
  });

  // Automatic requestAnimationFrame smooth scrolling
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameTimeRef.current = null;
      return;
    }

    const container = scrollContainerRef.current;
    if (!container) return;
    scrollPosRef.current = container.scrollTop;

    const step = (timestamp) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = timestamp;
      }
      const dt = (timestamp - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = timestamp;

      const maxScroll = Math.max(1, container.scrollHeight - container.clientHeight);
      scrollPosRef.current = Math.min(maxScroll, scrollPosRef.current + speed * dt);
      container.scrollTop = scrollPosRef.current;
      setProgress(Math.round((scrollPosRef.current / maxScroll) * 100));

      if (scrollPosRef.current < maxScroll) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setIsPlaying(false);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, speed]);

  // Manual scroll listener to keep progress synced
  const handleManualScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    scrollPosRef.current = container.scrollTop;
    const maxScroll = Math.max(1, container.scrollHeight - container.clientHeight);
    setProgress(Math.round((container.scrollTop / maxScroll) * 100));
  };

  useSmoothWheelScroll(scrollContainerRef, scrollPosRef, setProgress);

  // Socket.IO Studio Remote sync
  useEffect(() => {
    const socket = getStudioSocket();
    socket.emit('join-studio', { roomId, role: 'prompter' });

    const onRoomPeers = ({ peers }) => setPeersCount(peers);

    const onRemoteCommand = ({ command, payload, state }) => {
      if (!state) return;
      if (command === 'TOGGLE_PLAY') setIsPlaying(state.isPlaying);
      if (command === 'SET_SPEED') setSpeed(state.speed);
      if (command === 'SET_FONT_SIZE') setFontSize(state.fontSize);
      if (command === 'TOGGLE_MIRROR_X') setMirrorX(state.mirrorX);
      if (command === 'TOGGLE_MIRROR_Y') setMirrorY(state.mirrorY);
      if (command === 'RESET_SCROLL') {
        setIsPlaying(false);
        scrollPosRef.current = 0;
        lastMatchedWordIdxRef.current = 0;
        if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
        setProgress(0);
      }
      if (command === 'JUMP_PROGRESS' && scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        const maxScroll = Math.max(1, container.scrollHeight - container.clientHeight);
        const targetTop = (state.progress / 100) * maxScroll;
        scrollPosRef.current = targetTop;
        container.scrollTop = targetTop;
        setProgress(state.progress);
      }
      if (command === 'SELECT_SCRIPT' && payload?.scriptId) {
        setActiveScriptId(payload.scriptId);
      }
      if (command === 'TOGGLE_VOICE_SCROLL') {
        setVoiceScrollEnabled(state.voiceScrollEnabled);
      }
    };

    socket.on('room-peers', onRoomPeers);
    socket.on('remote-command', onRemoteCommand);

    return () => {
      socket.off('room-peers', onRoomPeers);
      socket.off('remote-command', onRemoteCommand);
    };
  }, [roomId, setActiveScriptId]);

  // Broadcast telemetry to connected remote controllers
  useEffect(() => {
    const socket = getStudioSocket();
    socket.emit('telemetry-update', {
      roomId,
      patch: {
        isPlaying,
        speed,
        fontSize,
        mirrorX,
        mirrorY,
        progress,
        voiceScrollEnabled,
        scriptId: activeScript?._id || '',
        scriptTitle: activeScript?.title || '',
        language: activeScript?.language || 'en',
      },
    });
  }, [
    roomId,
    isPlaying,
    speed,
    fontSize,
    mirrorX,
    mirrorY,
    progress,
    voiceScrollEnabled,
    activeScript?._id,
    activeScript?.title,
    activeScript?.language,
  ]);

  const handleToggleVoice = () => {
    if (isListening) {
      stopListening();
      setVoiceScrollEnabled(false);
    } else {
      setVoiceScrollEnabled(true);
      startListening(speechLang);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    scrollPosRef.current = 0;
    lastMatchedWordIdxRef.current = 0;
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    setProgress(0);
    resetTranscript();
    broadcastControlPatch({ isPlaying: false, progress: 0, resetSeq: Date.now() });
  };

  // Sync with Admin Control panel (BroadcastChannel + /api/control polling)
  useEffect(() => {
    const applyControlState = (state, fromServer = false) => {
      if (!state) return;
      if (fromServer && typeof state.version === 'number') {
        if (state.version <= lastControlVersionRef.current) return;
        lastControlVersionRef.current = state.version;
      } else {
        if (!state.updatedAtMs || state.updatedAtMs <= lastControlUpdatedRef.current) return;
        lastControlUpdatedRef.current = state.updatedAtMs;
      }

      if (state.deviceName && state.deviceSeenAt && Date.now() - state.deviceSeenAt < 15000) {
        setRemoteDeviceName(state.deviceName);
      } else if (state.deviceSeenAt && Date.now() - state.deviceSeenAt >= 15000) {
        setRemoteDeviceName('');
      }
      if (typeof state.isPlaying === 'boolean') setIsPlaying(state.isPlaying);
      if (typeof state.speed === 'number') setSpeed(state.speed);
      if (typeof state.fontSize === 'number') setFontSize(state.fontSize);
      if (typeof state.mirrorX === 'boolean') setMirrorX(state.mirrorX);
      if (typeof state.mirrorY === 'boolean') setMirrorY(state.mirrorY);
      if (state.scriptId && state.scriptId !== activeScriptIdRef.current) {
        setActiveScriptId(state.scriptId);
      }
      if (typeof state.resetSeq === 'number' && state.resetSeq > lastResetSeqRef.current) {
        lastResetSeqRef.current = state.resetSeq;
        setIsPlaying(false);
        scrollPosRef.current = 0;
        lastMatchedWordIdxRef.current = 0;
        if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
        setProgress(0);
      }
    };

    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('teleprompter_control');
      channel.onmessage = (e) => {
        if (e.data?.type === 'REQUEST_SYNC' && !isExternalMode) {
          channel.postMessage({
            scriptId: activeScriptIdRef.current,
            isPlaying,
            speed,
            fontSize,
            mirrorX,
            mirrorY,
            updatedAtMs: Date.now(),
          });
          return;
        }
        applyControlState(e.data, false);
      };
      if (isExternalMode) {
        channel.postMessage({ type: 'REQUEST_SYNC' });
      }
    }

    const onStorage = (e) => {
      if (e.key === 'teleprompter_control_v1' && e.newValue) {
        try {
          applyControlState(JSON.parse(e.newValue), false);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);

    const fetchLatest = async () => {
      const state = await api.getControlState();
      if (state) applyControlState(state, true);
    };
    fetchLatest();

    const pollTimer = setInterval(fetchLatest, 500);

    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('storage', onStorage);
      if (channel) channel.close();
    };
  }, [setActiveScriptId]);

  const broadcastControlPatch = useCallback(
    async (patch) => {
      if (isExternalMode) return;
      const res = await api.updateControlState(patch);
      if (res?.version) {
        lastControlVersionRef.current = Math.max(lastControlVersionRef.current, res.version);
      }
    },
    [isExternalMode]
  );

  const openExternalMonitor = async () => {
    // Sync current active script & prompter settings so External Monitor matches immediately
    broadcastControlPatch({
      scriptId: activeScript?._id || '',
      isPlaying,
      speed,
      fontSize,
      mirrorX,
      mirrorY,
    });

    const url = `${window.location.origin}/prompter?mode=external`;
    const cached = extScreenRef.current;
    const fallbackLeft = (window.screen.availLeft || 0) + (window.screen.availWidth || window.screen.width || 1280);
    const left = cached ? cached.availLeft : fallbackLeft;
    const top = cached ? cached.availTop : 0;
    const width = cached ? cached.availWidth : 1280;
    const height = cached ? cached.availHeight : 720;
    const features = `popup=yes,left=${left},top=${top},width=${width},height=${height}`;

    // Open synchronously inside click handler so popup blockers never block it
    const win = window.open(url, 'teleprompter-external-monitor', features);
    if (!win) return;

    try {
      if ('getScreenDetails' in window) {
        const details = await window.getScreenDetails();
        const ext =
          details.screens.find((s) => !s.isInternal) ||
          details.screens.find((s) => s !== details.currentScreen);
        if (ext) {
          extScreenRef.current = ext;
          const label = ext.label?.trim() || 'External Display';
          setExternalDisplayName(`${label} (${ext.width}×${ext.height})`);
          win.moveTo(ext.availLeft, ext.availTop);
          win.resizeTo(ext.availWidth, ext.availHeight);
          setTimeout(() => {
            try {
              win.moveTo(ext.availLeft, ext.availTop);
              win.resizeTo(ext.availWidth, ext.availHeight);
            } catch {
              // ignore
            }
          }, 300);
        }
      }
    } catch {
      // Safari or permission denied: user can drag the popup window onto the HDMI monitor
    }

    win.focus();
  };

  // Detect connected HDMI external display automatically when extended
  useEffect(() => {
    if (isExternalMode) return;
    const detectDisplay = async () => {
      try {
        if ('getScreenDetails' in window) {
          const perm = await navigator.permissions?.query({ name: 'window-management' }).catch(() => null);
          if (!perm || perm.state === 'granted') {
            const details = await window.getScreenDetails();
            const ext =
              details.screens.find((s) => !s.isInternal) ||
              details.screens.find((s) => s !== details.currentScreen);
            if (ext) {
              extScreenRef.current = ext;
              const label = ext.label?.trim() || 'External Display';
              setExternalDisplayName(`${label} (${ext.width}×${ext.height})`);
              return;
            }
          }
        }
      } catch {
        // ignore
      }
      extScreenRef.current = null;
      if (window.screen?.isExtended) {
        setExternalDisplayName('External HDMI Display');
      } else {
        setExternalDisplayName('');
      }
    };
    detectDisplay();
    const timer = setInterval(detectDisplay, 5000);
    return () => clearInterval(timer);
  }, [isExternalMode]);

  // When running in External Monitor mode, report screen name/resolution back to Studio
  useEffect(() => {
    if (!isExternalMode) return;
    const reportExternalScreen = async () => {
      let label = `External Monitor (${window.screen.width}×${window.screen.height})`;
      try {
        if ('getScreenDetails' in window) {
          const perm = await navigator.permissions?.query({ name: 'window-management' }).catch(() => null);
          if (!perm || perm.state === 'granted') {
            const details = await window.getScreenDetails();
            const cur = details.currentScreen;
            if (cur) {
              label = `${cur.label?.trim() || 'External Display'} (${cur.width}×${cur.height})`;
            }
          }
        }
      } catch {
        // ignore
      }
      api.updateControlState({
        externalMonitorName: label,
        externalMonitorSeenAt: Date.now(),
      });
    };

    reportExternalScreen();
    const hb = setInterval(reportExternalScreen, 3000);
    return () => clearInterval(hb);
  }, [isExternalMode]);

  const fullScreenHandle = useFullScreenHandle();

  const toggleFullscreen = useCallback(() => {
    if (fullScreenHandle.active) {
      fullScreenHandle.exit();
    } else {
      fullScreenHandle.enter();
    }
  }, [fullScreenHandle]);

  // Keyboard shortcuts via react-hotkeys-hook
  useHotkeys(
    'space',
    (e) => {
      e.preventDefault();
      const next = !isPlaying;
      setIsPlaying(next);
      broadcastControlPatch({ isPlaying: next });
    },
    { enabled: !isExternalMode },
    [isPlaying, broadcastControlPatch, isExternalMode]
  );

  useHotkeys(
    'r',
    () => {
      handleReset();
    },
    { enabled: !isExternalMode }
  );

  useHotkeys(
    'up',
    (e) => {
      e.preventDefault();
      const next = Math.min(160, speed + 10);
      setSpeed(next);
      broadcastControlPatch({ speed: next });
    },
    { enabled: !isExternalMode },
    [speed, broadcastControlPatch, isExternalMode]
  );

  useHotkeys(
    'down',
    (e) => {
      e.preventDefault();
      const next = Math.max(10, speed - 10);
      setSpeed(next);
      broadcastControlPatch({ speed: next });
    },
    { enabled: !isExternalMode },
    [speed, broadcastControlPatch, isExternalMode]
  );

  useHotkeys(
    'm',
    () => {
      const next = !mirrorX;
      setMirrorX(next);
      broadcastControlPatch({ mirrorX: next });
    },
    { enabled: !isExternalMode },
    [mirrorX, broadcastControlPatch, isExternalMode]
  );

  useHotkeys('f', () => toggleFullscreen(), [toggleFullscreen]);

  const estimatedWpm = Math.round((speed / 45) * 130);

  return (
    <FullScreen
      handle={fullScreenHandle}
      onChange={(state) => setIsFullscreen(state)}
    >
    <div ref={stageRef} className={isExternalMode ? 'h-screen w-screen bg-black' : 'flex flex-col gap-4 bg-zinc-950'}>
      {/* Studio Top Bar (hidden on External Monitor) */}
      {!isExternalMode && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Anchor Name
            </label>
            <select
              value={activeScript?._id || ''}
              onChange={(e) => {
                setActiveScriptId(e.target.value);
                broadcastControlPatch({ scriptId: e.target.value, isPlaying: false, progress: 0 });
              }}
              className="mt-0.5 max-w-xs rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none font-malayalam"
            >
              {scripts.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.author || s.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {externalDisplayName && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Monitor className="h-3.5 w-3.5" />
              {externalDisplayName}
            </span>
          )}
          {remoteDeviceName && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
              <Smartphone className="h-3.5 w-3.5" />
              {remoteDeviceName}
            </span>
          )}
          <button
            onClick={openExternalMonitor}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
            title="Open on HDMI External Monitor (applies Mirror X/Y)"
          >
            <ExternalLink className="h-4 w-4" />
            External Monitor (HDMI)
          </button>
          <button
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
            title="Toggle Studio Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>
      )}

      {/* Main Teleprompter Stage */}
      <div className={isExternalMode ? 'h-full w-full' : 'flex flex-col gap-3'}>
          {/* Controls Strip (hidden on External Monitor) */}
          {!isExternalMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const next = !isPlaying;
                  setIsPlaying(next);
                  broadcastControlPatch({ isPlaying: next });
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  isPlaying
                    ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                    : 'bg-cyan-500 text-zinc-950 hover:bg-cyan-400'
                }`}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? 'Pause' : 'Start Scroll'}
              </button>

              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-700"
                title="Reset to top"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-zinc-400" />
                <span className="text-xs text-zinc-400">Speed</span>
                <input
                  type="range"
                  min={10}
                  max={160}
                  value={speed}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setSpeed(v);
                    broadcastControlPatch({ speed: v });
                  }}
                  className="w-44 accent-cyan-400"
                />
                <span className="w-16 font-mono-studio text-xs text-cyan-300">
                  ~{estimatedWpm} wpm
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-zinc-400" />
                <input
                  type="range"
                  min={26}
                  max={84}
                  value={fontSize}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setFontSize(v);
                    broadcastControlPatch({ fontSize: v });
                  }}
                  className="w-20 accent-cyan-400"
                />
                <span className="font-mono-studio text-xs text-zinc-300">{fontSize}px</span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    const next = !mirrorX;
                    setMirrorX(next);
                    broadcastControlPatch({ mirrorX: next });
                  }}
                  className={`rounded-lg border p-2 text-xs ${
                    mirrorX
                      ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Mirror External Monitor Horizontal (Beam-splitter Glass)"
                >
                  <FlipHorizontal className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    const next = !mirrorY;
                    setMirrorY(next);
                    broadcastControlPatch({ mirrorY: next });
                  }}
                  className={`rounded-lg border p-2 text-xs ${
                    mirrorY
                      ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title="Mirror External Monitor Vertical"
                >
                  <FlipVertical className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
          )}

          {/* Teleprompter Viewport */}
          <div
            ref={prompterBoxRef}
            className={
              isExternalMode
                ? 'relative h-screen w-screen overflow-hidden bg-black'
                : 'relative h-[74vh] min-h-[620px] overflow-hidden rounded-2xl border border-zinc-800 bg-black shadow-2xl'
            }
          >
            {/* Eyeline Guide Bar */}
            <div className="pointer-events-none absolute inset-x-0 top-[28%] z-10 flex items-center">
              <div className="h-0.5 w-3 bg-cyan-400" />
              <div className="h-px flex-1 bg-cyan-400/35" />
              <div className="h-0.5 w-3 bg-cyan-400" />
            </div>

            {/* Top/Bottom Gradient Fade */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-black to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-black to-transparent" />

            {/* Progress Pill */}
            <div className="absolute right-4 top-3 z-20 rounded-full bg-zinc-900/80 px-2.5 py-1 font-mono-studio text-[11px] text-zinc-300">
              {progress}%
            </div>

            {isExternalMode && !isFullscreen && (
              <div className="absolute left-4 top-3 z-20 flex items-center gap-2 opacity-70 transition hover:opacity-100">
                <button
                  onClick={toggleFullscreen}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-200"
                  title="Enter Fullscreen on External Monitor"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  Fullscreen
                </button>
                <button
                  onClick={() => setMirrorX((m) => !m)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    mirrorX
                      ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                      : 'border-zinc-700 bg-zinc-900/90 text-zinc-200'
                  }`}
                  title="Toggle Mirror X"
                >
                  <FlipHorizontal className="h-3.5 w-3.5" />
                  Mirror X
                </button>
              </div>
            )}

            <div
              ref={scrollContainerRef}
              onScroll={handleManualScroll}
              className={
                isExternalMode
                  ? 'studio-scroll h-full w-full overflow-y-auto overflow-x-hidden px-8 py-[28vh] sm:px-16'
                  : 'studio-scroll h-full overflow-y-auto overflow-x-hidden px-6 py-36 sm:px-12'
              }
            >
              {activeScript ? (
                <div
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight,
                    transform: isExternalMode
                      ? `scale(${mirrorX ? -1 : 1}, ${mirrorY ? -1 : 1})`
                      : 'none',
                    transformOrigin: 'center center',
                  }}
                  className="mx-auto w-full max-w-5xl space-y-8 font-medium tracking-wide text-zinc-50 font-malayalam"
                >
                  {parsedParagraphs.map((tokens, pIdx) => (
                    <p key={pIdx} className="break-words">
                      {tokens.map((tok) => (
                        <span
                          key={tok.idx}
                          ref={(el) => {
                            wordRefs.current[tok.idx] = el;
                          }}
                          className={
                            tok.isCue
                              ? 'mx-1 inline rounded bg-amber-500/20 px-2 py-0.5 text-[0.7em] font-semibold text-amber-300'
                              : 'mr-[0.28em] inline'
                          }
                        >
                          {tok.raw}
                        </span>
                      ))}
                    </p>
                  ))}
                  <div className="h-64" />
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-zinc-500">
                  Select or create a news script to begin.
                </div>
              )}
            </div>
          </div>

          {!isExternalMode && (
            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-zinc-500">
              <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">Space</kbd> Start / Stop</span>
              <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">R</kbd> Reset</span>
              <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">↑</kbd> / <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">↓</kbd> Speed</span>
              <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">M</kbd> Mirror External</span>
              <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">F</kbd> Fullscreen</span>
            </div>
          )}
      </div>
    </div>
    </FullScreen>
  );
}
