/**
 * Normalize text for speech-to-text comparison across English and Malayalam.
 * Strips bracketed cue markers like [PAUSE 2s], punctuation, and normalizes Unicode NFC.
 */
export function tokenizeWords(text = '') {
  const cleaned = text
    .normalize('NFC')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[.,!?;:'"“”‘’()—–\-…।|]/g, ' ')
    .toLowerCase()
    .trim();

  if (!cleaned) return [];
  return cleaned.split(/\s+/).filter(Boolean);
}

/**
 * Compute LCS-based word alignment and anchor performance metrics.
 */
export function evaluateAnchorSpeech({
  scriptContent = '',
  spokenTranscript = '',
  durationSeconds = 0,
  targetWpm = 130,
}) {
  const targetWords = tokenizeWords(scriptContent);
  const spokenWords = tokenizeWords(spokenTranscript);

  const m = targetWords.length;
  const n = spokenWords.length;

  // Guard against empty script
  if (m === 0) {
    return {
      accuracy: 0,
      wpm: 0,
      overallScore: 0,
      matchedWords: 0,
      totalWords: 0,
      omittedWords: 0,
      extraWords: n,
      wordDiff: [],
      feedback: 'No script content was provided for evaluation.',
    };
  }

  // Build DP table for LCS (for scripts up to ~2000 words this is fast)
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (targetWords[i - 1] === spokenWords[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
      }
    }
  }

  // Backtrack to build word-level diff
  const wordDiff = [];
  let i = m;
  let j = n;
  let matchedWords = 0;
  let omittedWords = 0;
  let extraWords = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && targetWords[i - 1] === spokenWords[j - 1]) {
      wordDiff.push({ word: targetWords[i - 1], status: 'matched' });
      matchedWords++;
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      wordDiff.push({ word: spokenWords[j - 1], status: 'extra' });
      extraWords++;
      j--;
    } else {
      wordDiff.push({ word: targetWords[i - 1], status: 'omitted' });
      omittedWords++;
      i--;
    }
  }
  wordDiff.reverse();

  const accuracy = Math.round((matchedWords / m) * 100);
  const safeDuration = Math.max(durationSeconds, 1);
  const wpm = n > 0 ? Math.round((n / safeDuration) * 60) : 0;

  // Pacing score: 100 if within +-15 WPM of targetWpm, decaying linearly
  const wpmDiff = Math.abs(wpm - targetWpm);
  const paceScore = n === 0 ? 0 : Math.max(0, Math.round(100 - Math.max(0, wpmDiff - 12) * 1.4));

  // Completeness: penalize heavy omissions
  const completeness = Math.round(((m - omittedWords) / m) * 100);

  const overallScore =
    n === 0
      ? 0
      : Math.min(100, Math.max(0, Math.round(accuracy * 0.65 + paceScore * 0.25 + completeness * 0.1)));

  const notes = [];
  if (n === 0) {
    notes.push('No speech was captured. Check microphone permissions or paste a transcript.');
  } else {
    if (accuracy >= 90) notes.push('Excellent script fidelity and articulation.');
    else if (accuracy >= 75) notes.push('Good delivery with minor word variations or skips.');
    else notes.push('Focus on tracking the prompt line-by-line to reduce skipped words.');

    if (wpm > targetWpm + 25) {
      notes.push(`Pacing is fast (${wpm} WPM vs ${targetWpm} WPM target). Slow down slightly for broadcast clarity.`);
    } else if (wpm < targetWpm - 25 && wpm > 0) {
      notes.push(`Pacing is slow (${wpm} WPM vs ${targetWpm} WPM target). Increase scroll speed or energy slightly.`);
    } else if (wpm > 0) {
      notes.push(`Great broadcast pacing (${wpm} WPM).`);
    }
  }

  return {
    accuracy,
    wpm,
    overallScore,
    matchedWords,
    totalWords: m,
    omittedWords,
    extraWords,
    wordDiff,
    feedback: notes.join(' '),
  };
}
