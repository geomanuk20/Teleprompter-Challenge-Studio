import { useState, useEffect } from 'react';
import { Settings, Save, RotateCcw, Monitor, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { detectConnectedDisplays } from '../utils/device';

export default function SettingsPage() {
  const [speed, setSpeed] = useState(45);
  const [fontSize, setFontSize] = useState(44);
  const [mirrorX, setMirrorX] = useState(false);
  const [mirrorY, setMirrorY] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [displays, setDisplays] = useState({ internalName: '', externalName: '' });
  const [allScreens, setAllScreens] = useState([]);
  const [monitorError, setMonitorError] = useState('');

  const refreshDisplays = async (requestPermission = false) => {
    if (requestPermission && 'getScreenDetails' in window) {
      try {
        const details = await window.getScreenDetails();
        setAllScreens(
          details.screens.map((s, idx) => ({
            id: idx,
            label: s.label?.trim() || (s.isInternal ? 'Internal Display' : `External Display ${idx + 1}`),
            isInternal: s.isInternal,
            width: s.width,
            height: s.height,
            availLeft: s.availLeft,
            availTop: s.availTop,
            availWidth: s.availWidth,
            availHeight: s.availHeight,
          }))
        );
      } catch {
        // permission denied or unsupported
      }
    }
    const detected = await detectConnectedDisplays();
    setDisplays(detected);
  };

  useEffect(() => {
    api.getControlState().then((state) => {
      if (!state) return;
      if (typeof state.speed === 'number') setSpeed(state.speed);
      if (typeof state.fontSize === 'number') setFontSize(state.fontSize);
      if (typeof state.mirrorX === 'boolean') setMirrorX(state.mirrorX);
      if (typeof state.mirrorY === 'boolean') setMirrorY(state.mirrorY);
    });
    refreshDisplays(false);
  }, []);

  const handleConnectExternalMonitor = async (targetScreen = null) => {
    setMonitorError('');
    const url = `${window.location.origin}/prompter?mode=external`;
    const fallbackLeft =
      (window.screen.availLeft || 0) + (window.screen.availWidth || window.screen.width || 1280);
    const left = targetScreen ? targetScreen.availLeft : fallbackLeft;
    const top = targetScreen ? targetScreen.availTop : 0;
    const width = targetScreen ? targetScreen.availWidth : 1280;
    const height = targetScreen ? targetScreen.availHeight : 720;

    // Must call window.open synchronously inside click handler so browser never blocks popup
    const win = window.open(
      url,
      'teleprompter-external-monitor',
      `popup=yes,left=${left},top=${top},width=${width},height=${height}`
    );

    if (!win) {
      setMonitorError('Popup was blocked by your browser. Please allow popups for this site and click again.');
      return;
    }

    api.updateControlState({ speed, fontSize, mirrorX, mirrorY });

    if (!targetScreen && 'getScreenDetails' in window) {
      try {
        const details = await window.getScreenDetails();
        const ext =
          details.screens.find((s) => !s.isInternal) ||
          details.screens.find((s) => s !== details.currentScreen);
        if (ext) {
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
      } catch {
        // ignore
      }
    }
    win.focus();
    refreshDisplays(true);
  };

  const handleSave = async () => {
    await api.updateControlState({ speed, fontSize, mirrorX, mirrorY });
    setSavedMsg('Studio configuration saved and synced.');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleResetDefaults = async () => {
    setSpeed(45);
    setFontSize(44);
    setMirrorX(false);
    setMirrorY(false);
    await api.updateControlState({ speed: 45, fontSize: 44, mirrorX: false, mirrorY: false });
    setSavedMsg('Reset to default studio settings.');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* External Monitor (HDMI) Connection Card */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
              <Monitor className="h-4 w-4 text-emerald-400" />
              External Monitor (HDMI) Connection
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Detect your HDMI external display and launch the mirrored teleprompter screen on it.
            </p>
          </div>
          <button
            onClick={() => refreshDisplays(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Detect Displays
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Internal Display</div>
            <div className="mt-1 text-xs font-semibold text-cyan-300">
              {displays.internalName || 'Detecting…'}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">External HDMI Display</div>
            <div
              className={`mt-1 text-xs font-semibold ${
                displays.externalName ? 'text-emerald-300' : 'text-zinc-500'
              }`}
            >
              {displays.externalName || 'Not detected (click Detect Displays)'}
            </div>
          </div>
        </div>

        {allScreens.length > 0 && (
          <div className="mt-3 space-y-2">
            {allScreens.map((scr) => (
              <div
                key={scr.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <span className="text-zinc-200">
                  {scr.label} ({scr.width}×{scr.height})
                  <span className="ml-2 text-zinc-500">
                    {scr.isInternal ? '· Internal' : '· External HDMI'}
                  </span>
                </span>
                <button
                  onClick={() => handleConnectExternalMonitor(scr)}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1 font-semibold text-cyan-300 hover:bg-cyan-500/25"
                >
                  <ExternalLink className="h-3 w-3" />
                  Send to This Screen
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4">
          <button
            onClick={() => handleConnectExternalMonitor(null)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <ExternalLink className="h-4 w-4" />
            Connect External Monitor (HDMI)
          </button>
          {monitorError && (
            <p className="mt-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {monitorError}
            </p>
          )}
        </div>
      </div>

      {/* Studio Defaults */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Settings className="h-4 w-4 text-cyan-400" />
          Studio Configuration
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Configure default scroll speed, text size, and External HDMI Monitor mirror orientation.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Default Scroll Speed</span>
              <span className="font-mono-studio text-cyan-300">{speed} px/s</span>
            </div>
            <input
              type="range"
              min={10}
              max={160}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="mt-2 w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Default Font Size</span>
              <span className="font-mono-studio text-zinc-200">{fontSize} px</span>
            </div>
            <input
              type="range"
              min={26}
              max={84}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="mt-2 w-full accent-cyan-400"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <label className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={mirrorX}
                onChange={(e) => setMirrorX(e.target.checked)}
                className="accent-cyan-400"
              />
              Mirror External Monitor Horizontal (X)
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={mirrorY}
                onChange={(e) => setMirrorY(e.target.checked)}
                className="accent-cyan-400"
              />
              Mirror External Monitor Vertical (Y)
            </label>
          </div>
        </div>

        {savedMsg && (
          <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {savedMsg}
          </p>
        )}

        <div className="mt-5 flex gap-3">
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
          >
            <Save className="h-4 w-4" />
            Save Configuration
          </button>
          <button
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Defaults
          </button>
        </div>
      </div>
    </div>
  );
}
