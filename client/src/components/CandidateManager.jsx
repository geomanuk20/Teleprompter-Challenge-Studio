import { useState } from 'react';
import { UserPlus, Trash2, Users, Mail, Phone, Award } from 'lucide-react';
import { api } from '../services/api';

const EMPTY_CANDIDATE = {
  name: '',
  email: '',
  phone: '',
  preferredLanguage: 'ml',
  experienceLevel: 'Intermediate',
  notes: '',
};

export default function CandidateManager({
  candidates,
  evaluations,
  onRefresh,
  onSelectForStudio,
}) {
  const [form, setForm] = useState(EMPTY_CANDIDATE);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await api.createCandidate(form);
      setForm(EMPTY_CANDIDATE);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await api.deleteCandidate(id);
    await onRefresh();
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Add Candidate Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 lg:col-span-4"
      >
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <UserPlus className="h-4 w-4 text-cyan-400" />
          Register Anchor / Candidate
        </h2>

        <div>
          <label className="block text-xs font-medium text-zinc-400">Full Name</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Devika Menon"
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-400">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="anchor@news.in"
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98..."
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-400">Preferred Language</label>
            <select
              value={form.preferredLanguage}
              onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-100"
            >
              <option value="ml">Malayalam</option>
              <option value="en">English</option>
              <option value="bilingual">Bilingual</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400">Experience</label>
            <select
              value={form.experienceLevel}
              onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
              className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-100"
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Pro Anchor</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400">Audition Notes</label>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Voice timbre, diction, camera presence..."
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
        >
          <UserPlus className="h-4 w-4" />
          {saving ? 'Adding…' : 'Add Candidate'}
        </button>
      </form>

      {/* Candidate Directory */}
      <div className="space-y-4 lg:col-span-8">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Users className="h-4 w-4 text-cyan-400" />
          Candidate Database ({candidates.length})
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {candidates.map((c) => {
            const cEvals = evaluations.filter((ev) => ev.candidateId === c._id);
            const avgScore = cEvals.length
              ? Math.round(cEvals.reduce((sum, ev) => sum + (ev.overallScore || 0), 0) / cEvals.length)
              : null;

            return (
              <div
                key={c._id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-100">{c.name}</h3>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300">
                          {c.experienceLevel}
                        </span>
                        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                          {c.preferredLanguage.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(c._id)}
                      className="rounded-lg border border-zinc-800 p-1.5 text-zinc-500 hover:text-rose-400"
                      title="Delete candidate"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-zinc-400">
                    {c.email && (
                      <p className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-zinc-500" />
                        {c.email}
                      </p>
                    )}
                    {c.phone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-zinc-500" />
                        {c.phone}
                      </p>
                    )}
                    {c.notes && <p className="pt-1 text-zinc-400">{c.notes}</p>}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                    <Award className="h-3.5 w-3.5 text-amber-400" />
                    {avgScore !== null ? `Avg ${avgScore}/100 (${cEvals.length} takes)` : 'No takes yet'}
                  </span>
                  <button
                    onClick={() => onSelectForStudio(c._id)}
                    className="rounded-lg bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                  >
                    Select in Studio
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
