import { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  useNavigate,
} from 'react-router-dom';
import {
  Tv,
  FileText,
  Sliders,
  Smartphone,
  Settings,
  Monitor,
} from 'lucide-react';
import { useStudioStore } from './store/useStudioStore';
import { api } from './services/api';
import { detectConnectedDisplays } from './utils/device';
import StudioPrompter from './components/StudioPrompter';
import ScriptManager from './components/ScriptManager';
import ScriptEditorPage from './components/ScriptEditorPage';
import AdminControl from './components/AdminControl';
import StudioRemote from './components/StudioRemote';
import SettingsPage from './components/SettingsPage';

const NAV_ITEMS = [
  { to: '/prompter', label: 'Prompter', icon: Tv },
  { to: '/operator', label: 'Operator', icon: Sliders },
  { to: '/scripts', label: 'Scripts', icon: FileText },
  { to: '/remote', label: 'Remote', icon: Smartphone },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function StudioShell() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const isExternalMode = params.get('mode') === 'external';
  const queryMode = params.get('mode');
  const initialRoom = (params.get('room') || 'STUDIO-1').toUpperCase();

  const [roomId, setRoomId] = useState(initialRoom);
  const [candidates] = useState([]);
  const [activeCandidateId, setActiveCandidateId] = useState('');
  const [internalDisplayName, setInternalDisplayName] = useState('');
  const [externalDisplayName, setExternalDisplayName] = useState('');
  const [remoteDeviceName, setRemoteDeviceName] = useState('');

  const { scripts, activeScriptId, setActiveScriptId, loading, loadScripts } = useStudioStore();

  useEffect(() => {
    if (queryMode === 'admin') {
      navigate('/operator', { replace: true });
    } else if (queryMode === 'remote') {
      navigate('/remote', { replace: true });
    }
  }, [queryMode, navigate]);

  useEffect(() => {
    loadScripts();

    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('teleprompter_scripts');
      channel.onmessage = () => loadScripts();
    }

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadScripts();
      }
    }, 2000);

    return () => {
      clearInterval(timer);
      if (channel) channel.close();
    };
  }, [loadScripts]);

  // Detect connected internal & external HDMI displays + remote device name globally
  useEffect(() => {
    if (isExternalMode) return;

    const checkDevices = async () => {
      const { internalName, externalName } = await detectConnectedDisplays();
      setInternalDisplayName(internalName);

      const ctrl = await api.getControlState();
      const activeExternalWindow =
        ctrl?.externalMonitorName &&
        ctrl?.externalMonitorSeenAt &&
        Date.now() - ctrl.externalMonitorSeenAt < 10000
          ? ctrl.externalMonitorName
          : '';

      setExternalDisplayName(externalName || activeExternalWindow);

      if (ctrl?.deviceName && ctrl?.deviceSeenAt && Date.now() - ctrl.deviceSeenAt < 15000) {
        setRemoteDeviceName(ctrl.deviceName);
      } else {
        setRemoteDeviceName('');
      }
    };

    checkDevices();
    const timer = setInterval(checkDevices, 3000);
    window.screen?.addEventListener?.('change', checkDevices);
    return () => {
      clearInterval(timer);
      window.screen?.removeEventListener?.('change', checkDevices);
    };
  }, [isExternalMode]);

  return (
    <div className={isExternalMode ? 'h-screen bg-black text-zinc-100' : 'min-h-screen bg-zinc-950 text-zinc-100'}>
      {!isExternalMode && (
        <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <NavLink to="/prompter" className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 text-zinc-950 font-bold shadow-lg shadow-cyan-500/20">
                  <Tv className="h-5 w-5" />
                </div>
                <h1 className="text-sm font-bold tracking-tight text-zinc-100 sm:text-base">
                  Whiteswan TV · LEMO OTT
                </h1>
              </NavLink>

              {internalDisplayName && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await detectConnectedDisplays(true);
                    setInternalDisplayName(res.internalName);
                    if (res.externalName) setExternalDisplayName(res.externalName);
                  }}
                  title="Click to detect exact display hardware names"
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                >
                  <Monitor className="h-3 w-3" />
                  Int: {internalDisplayName}
                </button>
              )}
              {externalDisplayName && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await detectConnectedDisplays(true);
                    setInternalDisplayName(res.internalName);
                    if (res.externalName) setExternalDisplayName(res.externalName);
                  }}
                  title="Click to refresh external display name"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <Monitor className="h-3 w-3" />
                  Ext: {externalDisplayName}
                </button>
              )}
              {remoteDeviceName && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-300">
                  <Smartphone className="h-3 w-3" />
                  {remoteDeviceName}
                </span>
              )}
            </div>

            <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-cyan-500 text-zinc-950 shadow-sm'
                          : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </header>
      )}

      <main className={isExternalMode ? 'h-screen w-screen overflow-hidden' : 'mx-auto max-w-7xl px-4 py-6'}>
        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-zinc-400">
            Loading Studio Workspace…
          </div>
        ) : isExternalMode ? (
          <StudioPrompter
            scripts={scripts}
            candidates={candidates}
            activeScriptId={activeScriptId}
            setActiveScriptId={setActiveScriptId}
            activeCandidateId={activeCandidateId}
            setActiveCandidateId={setActiveCandidateId}
            roomId={roomId}
            isExternalMode
            onEvaluationSaved={loadScripts}
          />
        ) : (
          <Routes>
            <Route path="/" element={<Navigate to="/prompter" replace />} />
            <Route
              path="/scripts"
              element={
                <ScriptManager
                  scripts={scripts}
                  onRefresh={loadScripts}
                  onLoadInPrompter={(id) => {
                    setActiveScriptId(id);
                    navigate('/prompter');
                  }}
                />
              }
            />
            <Route
              path="/scripts/editor/:id"
              element={<ScriptEditorPage scripts={scripts} onRefresh={loadScripts} />}
            />
            <Route
              path="/operator"
              element={
                <AdminControl
                  scripts={scripts}
                  activeScriptId={activeScriptId}
                  setActiveScriptId={setActiveScriptId}
                />
              }
            />
            <Route
              path="/admin"
              element={<Navigate to="/operator" replace />}
            />
            <Route
              path="/prompter"
              element={
                <StudioPrompter
                  scripts={scripts}
                  candidates={candidates}
                  activeScriptId={activeScriptId}
                  setActiveScriptId={setActiveScriptId}
                  activeCandidateId={activeCandidateId}
                  setActiveCandidateId={setActiveCandidateId}
                  roomId={roomId}
                  onEvaluationSaved={loadScripts}
                />
              }
            />
            <Route path="/teleprompter" element={<Navigate to="/prompter" replace />} />
            <Route
              path="/remote"
              element={<StudioRemote roomId={roomId} setRoomId={setRoomId} scripts={scripts} />}
            />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/prompter" replace />} />
          </Routes>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StudioShell />
    </BrowserRouter>
  );
}
