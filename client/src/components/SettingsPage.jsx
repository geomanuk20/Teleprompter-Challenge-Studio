import { useState, useEffect } from 'react';
import { Settings, Save, RotateCcw } from 'lucide-react';
import { api } from '../services/api';

export default function SettingsPage() {
  const [speed, setSpeed] = useState(45);
  const [fontSize, setFontSize] = useState(44);
  const [mirrorX, setMirrorX] = useState(false);
  const [mirrorY, setMirrorY] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api.getControlState().then((state) => {
      if (!state) return;
      if (typeof state.speed === 'number') setSpeed(state.speed);
      if (typeof state.fontSize === 'number') setFontSize(state.fontSize);
      if (typeof state.mirrorX === 'boolean') setMirrorX(state.mirrorX);
      if (typeof state.mirrorY === 'boolean') setMirrorY(state.mirrorY);
    });
  }, []);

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
