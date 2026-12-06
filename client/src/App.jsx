import { useState, useEffect, useCallback } from 'react';
import {
  Tv,
  FileText,
  Shield,
} from 'lucide-react';
import { api } from './services/api';
import StudioPrompter from './components/StudioPrompter';
import ScriptManager from './components/ScriptManager';
import AdminControl from './components/AdminControl';

const TABS = [
  { id: 'prompter', label: 'Studio Prompter', icon: Tv },
  { id: 'scripts', label: 'News Scripts', icon: FileText },
  { id: 'admin', label: 'Admin', icon: Shield },
];

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isExternalMode = params.get('mode') === 'external';
  const initialMode = params.get('mode') === 'admin' ? 'admin' : 'prompter';
  const initialRoom = (params.get('room') || 'STUDIO-1').toUpperCase();

  const [activeTab, setActiveTab] = useState(initialMode);
  const [roomId] = useState(initialRoom);
  const [scripts, setScripts] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [activeScriptId, setActiveScriptId] = useState('');
  const [activeCandidateId, setActiveCandidateId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const scriptList = await api.getScripts();
      setScripts(scriptList);
      setActiveScriptId((prev) => {
        if (prev && scriptList.some((s) => s._id === prev)) return prev;
        return scriptList[0]?._id || '';
      });
    } catch (err) {
      console.error('Failed to load studio data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();

    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('teleprompter_scripts');
      channel.onmessage = () => loadAll();
    }

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAll();
      }
    }, 2000);

    return () => {
      clearInterval(timer);
      if (channel) channel.close();
    };
  }, [loadAll]);

  return (
    <div className={isExternalMode ? 'h-screen bg-black text-zinc-100' : 'min-h-screen bg-zinc-950 text-zinc-100'}>
      {/* Top Broadcast Navigation (hidden on External Monitor mode) */}
      {!isExternalMode && (
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 text-zinc-950 font-bold shadow-lg shadow-cyan-500/20">
              <Tv className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-zinc-100 sm:text-base">
                Teleprompter Challenge Studio
              </h1>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-cyan-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>
      )}

      {/* Main Content */}
      <main className={isExternalMode ? 'h-screen w-screen overflow-hidden' : 'mx-auto max-w-7xl px-4 py-6'}>
        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-zinc-400">
            Loading Studio Workspace…
          </div>
        ) : (
          <>
            {activeTab === 'prompter' && (
              <StudioPrompter
                scripts={scripts}
                candidates={candidates}
                activeScriptId={activeScriptId}
                setActiveScriptId={setActiveScriptId}
                activeCandidateId={activeCandidateId}
                setActiveCandidateId={setActiveCandidateId}
                roomId={roomId}
                isExternalMode={isExternalMode}
                onEvaluationSaved={() => {
                  loadAll();
                }}
              />
            )}

            {activeTab === 'scripts' && (
              <ScriptManager
                scripts={scripts}
                onRefresh={loadAll}
                onLoadInPrompter={(id) => {
                  setActiveScriptId(id);
                  setActiveTab('prompter');
                }}
              />
            )}

            {activeTab === 'admin' && (
              <AdminControl
                scripts={scripts}
                activeScriptId={activeScriptId}
                setActiveScriptId={setActiveScriptId}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
