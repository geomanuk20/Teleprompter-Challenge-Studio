import { Link } from 'react-router-dom';
import {
  Tv,
  FileText,
  ListOrdered,
  Sliders,
  Smartphone,
  Settings,
  Play,
  Plus,
} from 'lucide-react';

export default function NewsroomDashboard({ scripts, activeScriptId, setActiveScriptId }) {
  const activeScript = scripts.find((s) => s._id === activeScriptId) || scripts[0] || null;
  const totalWords = scripts.reduce(
    (sum, s) => sum + (s.content?.trim().split(/\s+/).filter(Boolean).length || 0),
    0
  );

  const cards = [
    {
      to: '/prompter',
      title: 'Anchor Prompter',
      desc: 'Full-width reading screen & HDMI external monitor',
      icon: Tv,
      accent: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
    },
    {
      to: '/operator',
      title: 'Operator Control',
      desc: 'Start/stop scroll, vertical speed fader & live preview',
      icon: Sliders,
      accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    },
    {
      to: '/scripts',
      title: 'Manage Scripts',
      desc: 'Create, edit, and organize newsroom scripts',
      icon: FileText,
      accent: 'text-violet-300 bg-violet-500/15 border-violet-500/30',
    },
    {
      to: '/rundown',
      title: 'News Rundown',
      desc: 'Drag and drop to arrange news reading order',
      icon: ListOrdered,
      accent: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
    },
    {
      to: '/remote',
      title: 'Mobile Remote',
      desc: 'Handheld remote controller for anchor or producer',
      icon: Smartphone,
      accent: 'text-rose-300 bg-rose-500/15 border-rose-500/30',
    },
    {
      to: '/settings',
      title: 'Studio Settings',
      desc: 'Configure default speed, font size, and mirror defaults',
      icon: Settings,
      accent: 'text-zinc-300 bg-zinc-700/30 border-zinc-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Total News Scripts
          </div>
          <div className="mt-1 font-mono-studio text-3xl font-bold text-cyan-300">
            {scripts.length}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Total Script Words
          </div>
          <div className="mt-1 font-mono-studio text-3xl font-bold text-zinc-100">
            {totalWords}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Active Anchor / Script
          </div>
          <div className="mt-1 truncate text-lg font-semibold text-emerald-300 font-malayalam">
            {activeScript ? activeScript.author || activeScript.title : 'None selected'}
          </div>
        </div>
      </div>

      {/* Quick Navigation Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.to}
              to={c.to}
              className="group flex items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 transition hover:border-zinc-700 hover:bg-zinc-900"
            >
              <div className={`rounded-xl border p-3 ${c.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-cyan-300">
                  {c.title}
                </h3>
                <p className="mt-1 text-xs text-zinc-400">{c.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Recent Scripts Quick Launch */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Newsroom Queue</h2>
          <Link
            to="/scripts/editor/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" />
            New Script
          </Link>
        </div>

        {scripts.length === 0 ? (
          <p className="text-xs text-zinc-500">No scripts yet. Create your first news script.</p>
        ) : (
          <div className="divide-y divide-zinc-800">
            {scripts.slice(0, 6).map((s, idx) => (
              <div key={s._id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-studio text-xs text-zinc-500">#{idx + 1}</span>
                    <span className="truncate text-sm font-medium text-zinc-100 font-malayalam">
                      {s.author || s.title}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-zinc-400 font-malayalam">
                    {s.content}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    to={`/scripts/editor/${s._id}`}
                    className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                  >
                    Edit
                  </Link>
                  <Link
                    to="/prompter"
                    onClick={() => setActiveScriptId(s._id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    <Play className="h-3 w-3" />
                    Read
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
