import { useState } from 'react';
import { Plus, Trash2, Edit3, Play, FileText, Globe } from 'lucide-react';
import { api } from '../services/api';

const EMPTY_FORM = {
  title: '',
  category: 'Breaking News',
  language: 'ml',
  estimatedWpm: 125,
  author: '',
  content: '',
};

export default function ScriptManager({ scripts, onRefresh, onLoadInPrompter }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [langFilter, setLangFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = scripts.filter((s) => (langFilter === 'all' ? true : s.language === langFilter));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.content.trim()) return;
    const payload = {
      ...form,
      title: form.author?.trim() || form.content.trim().split(/\n/)[0].slice(0, 60),
    };
    setSaving(true);
    setErrorMsg('');
    try {
      if (editingId) {
        await api.updateScript(editingId, payload);
      } else {
        await api.createScript(payload);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save script.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (script) => {
    setEditingId(script._id);
    setForm({
      title: script.title,
      category: script.category || 'Breaking News',
      language: script.language || 'en',
      estimatedWpm: script.estimatedWpm || 130,
      author: script.author || 'Newsroom Desk',
      content: script.content,
    });
  };

  const handleDelete = async (id) => {
    await api.deleteScript(id);
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    await onRefresh();
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Script Editor Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 lg:col-span-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <FileText className="h-4 w-4 text-cyan-400" />
            {editingId ? 'Edit News Script' : 'New News Script'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs text-zinc-400 hover:text-zinc-200"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400">Anchor Name</label>
          <input
            type="text"
            required
            autoComplete="off"
            value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })}
            placeholder="e.g. Ananya Nair"
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-400">Language</label>
            <select
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-100"
            >
              <option value="ml">Malayalam (ml)</option>
              <option value="en">English (en)</option>
              <option value="bilingual">Bilingual</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-100"
            >
              <option>Breaking News</option>
              <option>Prime Time</option>
              <option>Weather</option>
              <option>Sports</option>
              <option>Tech</option>
              <option>General</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400">Target WPM</label>
            <input
              type="number"
              min={60}
              max={220}
              value={form.estimatedWpm}
              onChange={(e) => setForm({ ...form, estimatedWpm: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400">
            Teleprompter Script Body (supports Noto Sans Malayalam &amp; [PAUSE] cues)
          </label>
          <textarea
            rows={9}
            required
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder="നമസ്കാരം, പ്രധാന വാർത്തകളിലേക്ക് സ്വാഗതം..."
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm leading-relaxed text-zinc-100 focus:border-cyan-500 focus:outline-none font-malayalam"
          />
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {saving ? 'Saving…' : editingId ? 'Update Script' : 'Save News Script'}
        </button>
      </form>

      {/* Script List */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-100">
            Newsroom Scripts ({filtered.length})
          </h2>
          <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            {['all', 'ml', 'en', 'bilingual'].map((lang) => (
              <button
                key={lang}
                onClick={() => setLangFilter(lang)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                  langFilter === lang
                    ? 'bg-cyan-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {lang === 'all' ? 'All' : lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filtered.map((script) => {
            const wordCount = script.content.trim().split(/\s+/).filter(Boolean).length;
            return (
              <div
                key={script._id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 transition hover:border-zinc-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                        <Globe className="h-3 w-3" />
                        {script.language.toUpperCase()}
                      </span>
                      <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] text-zinc-300">
                        {script.category}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {wordCount} words · {script.estimatedWpm} WPM
                        {script.author ? ` · Anchor: ${script.author}` : ''}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-zinc-100 font-malayalam">
                      {script.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onLoadInPrompter(script._id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Load
                    </button>
                    <button
                      onClick={() => handleEdit(script)}
                      className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-zinc-100"
                      title="Edit script"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(script._id)}
                      className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-rose-400"
                      title="Delete script"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-400 font-malayalam">
                  {script.content}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
