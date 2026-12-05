import { useState } from 'react';
import { BarChart3, Sparkles, Trash2, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { api } from '../services/api';

export default function EvaluationDashboard({
  evaluations,
  scripts,
  candidates,
  onRefresh,
}) {
  const [selectedScriptId, setSelectedScriptId] = useState(scripts[0]?._id || '');
  const [selectedCandidateId, setSelectedCandidateId] = useState(candidates[0]?._id || '');
  const [spokenText, setSpokenText] = useState('');
  const [durationSec, setDurationSec] = useState(35);
  const [liveResult, setLiveResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const activeScript = scripts.find((s) => s._id === selectedScriptId) || scripts[0];
  const activeCandidate = candidates.find((c) => c._id === selectedCandidateId) || candidates[0];

  const handleAnalyze = async () => {
    if (!activeScript) return;
    setAnalyzing(true);
    try {
      const res = await api.analyzeSpeech({
        scriptContent: activeScript.content,
        spokenTranscript: spokenText,
        durationSeconds: durationSec,
        targetWpm: activeScript.estimatedWpm || 130,
      });
      setLiveResult(res);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveSandbox = async () => {
    if (!activeScript || !spokenText.trim()) return;
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('candidateId', activeCandidate?._id || '');
      formData.append('candidateName', activeCandidate?.name || 'Guest Anchor');
      formData.append('scriptId', activeScript._id);
      formData.append('scriptTitle', activeScript.title);
      formData.append('scriptContent', activeScript.content);
      formData.append('language', activeScript.language);
      formData.append('spokenTranscript', spokenText);
      formData.append('durationSeconds', String(durationSec));
      formData.append('targetWpm', String(activeScript.estimatedWpm || 130));
      const saved = await api.saveEvaluation(formData);
      setLiveResult(saved);
      await onRefresh();
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id) => {
    await api.deleteEvaluation(id);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Interactive Speech-to-Text Analyzer */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Speech-to-Text Anchor Evaluation Analyzer
            </h2>
            <p className="text-xs text-zinc-400">
              Compare spoken delivery against any news script (supports Malayalam &amp; English).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-400">Script</label>
                <select
                  value={activeScript?._id || ''}
                  onChange={(e) => setSelectedScriptId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 font-malayalam"
                >
                  {scripts.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400">Candidate</label>
                <select
                  value={activeCandidate?._id || ''}
                  onChange={(e) => setSelectedCandidateId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100"
                >
                  {candidates.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-400">Spoken Transcript</label>
                <button
                  type="button"
                  onClick={() => activeScript && setSpokenText(activeScript.content)}
                  className="text-[11px] text-cyan-400 hover:underline"
                >
                  Fill Sample from Script
                </button>
              </div>
              <textarea
                rows={4}
                value={spokenText}
                onChange={(e) => setSpokenText(e.target.value)}
                placeholder="Paste or type spoken transcript here to test evaluation..."
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 font-malayalam"
              />
            </div>

            <div className="flex items-center gap-3">
              <div className="w-32">
                <label className="block text-xs font-medium text-zinc-400">Duration (sec)</label>
                <input
                  type="number"
                  min={1}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100"
                />
              </div>
              <button
                onClick={handleAnalyze}
                disabled={analyzing || !spokenText.trim()}
                className="mt-5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-40"
              >
                Analyze
              </button>
              <button
                onClick={handleSaveSandbox}
                disabled={analyzing || !spokenText.trim()}
                className="mt-5 rounded-xl bg-violet-500 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-400 disabled:opacity-40"
              >
                Save to DB
              </button>
            </div>
          </div>

          {/* Live Analysis Diff Output */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 lg:col-span-7">
            {liveResult ? (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-lg bg-zinc-900 p-2.5 text-center">
                    <div className="text-[11px] text-zinc-400">Score</div>
                    <div className="text-lg font-bold text-violet-300">
                      {liveResult.overallScore}/100
                    </div>
                  </div>
                  <div className="rounded-lg bg-zinc-900 p-2.5 text-center">
                    <div className="text-[11px] text-zinc-400">Accuracy</div>
                    <div className="text-lg font-bold text-emerald-300">{liveResult.accuracy}%</div>
                  </div>
                  <div className="rounded-lg bg-zinc-900 p-2.5 text-center">
                    <div className="text-[11px] text-zinc-400">Pace</div>
                    <div className="text-lg font-bold text-cyan-300">{liveResult.wpm} WPM</div>
                  </div>
                  <div className="rounded-lg bg-zinc-900 p-2.5 text-center">
                    <div className="text-[11px] text-zinc-400">Omitted</div>
                    <div className="text-lg font-bold text-rose-300">{liveResult.omittedWords}</div>
                  </div>
                </div>

                <p className="text-xs text-zinc-300">{liveResult.feedback}</p>

                {liveResult.wordDiff && (
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 text-sm leading-relaxed font-malayalam">
                    {liveResult.wordDiff.map((item, idx) => (
                      <span
                        key={idx}
                        className={
                          item.status === 'matched'
                            ? 'mr-1.5 inline-block text-emerald-300'
                            : item.status === 'omitted'
                              ? 'mr-1.5 inline-block rounded bg-rose-500/20 px-1 text-rose-300 line-through'
                              : 'mr-1.5 inline-block rounded bg-amber-500/20 px-1 text-amber-300'
                        }
                      >
                        {item.word}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-full min-h-[160px] items-center justify-center text-xs text-zinc-500">
                Run an analysis or record a take in the Studio to inspect word-by-word alignment.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Evaluations History */}
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <BarChart3 className="h-4 w-4 text-cyan-400" />
          Recorded Anchor Evaluations ({evaluations.length})
        </h2>

        {evaluations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
            No evaluations saved yet. Record a take in the Studio Prompter or use the analyzer above.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {evaluations.map((ev) => (
              <div
                key={ev._id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-100">{ev.candidateName}</h3>
                      <p className="text-xs text-zinc-400 font-malayalam">{ev.scriptTitle}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-violet-500/20 px-2.5 py-1 font-mono-studio text-xs font-bold text-violet-300">
                        {ev.overallScore}/100
                      </span>
                      <button
                        onClick={() => handleDelete(ev._id)}
                        className="rounded-lg border border-zinc-800 p-1.5 text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-300">
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {ev.accuracy}% accuracy ({ev.matchedWords}/{ev.totalWords})
                    </span>
                    <span className="inline-flex items-center gap-1 text-cyan-300">
                      <Clock className="h-3.5 w-3.5" />
                      {ev.wpm} WPM ({ev.durationSeconds}s)
                    </span>
                    {ev.omittedWords > 0 && (
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {ev.omittedWords} omitted
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs text-zinc-400">{ev.feedback}</p>

                  {ev.videoUrl && (
                    <video
                      src={ev.videoUrl}
                      controls
                      className="mt-3 aspect-video w-full rounded-xl border border-zinc-800 bg-black"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
