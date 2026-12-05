import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { evaluationsStore } from '../db/store.js';
import { evaluateAnchorSpeech } from '../utils/evaluateSpeech.js';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.NOW_REGION ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.cwd().startsWith('/var/task')
);
const UPLOADS_DIR = IS_SERVERLESS
  ? '/tmp/teleprompter-uploads'
  : path.resolve(process.cwd(), 'uploads');
try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch {
  // Ignore if read-only filesystem
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname) || '.webm';
    cb(null, `take-${Date.now()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 150 * 1024 * 1024 },
});

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { candidateId } = req.query;
    const filter = candidateId ? { candidateId } : {};
    const list = await evaluationsStore.list(filter);
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// Analyze transcript without persisting
router.post('/analyze', (req, res) => {
  const { scriptContent, spokenTranscript, durationSeconds, targetWpm } = req.body;
  const analysis = evaluateAnchorSpeech({
    scriptContent,
    spokenTranscript,
    durationSeconds: Number(durationSeconds) || 0,
    targetWpm: Number(targetWpm) || 130,
  });
  res.json(analysis);
});

// Save evaluation (supports optional multipart video upload)
router.post('/', upload.single('video'), async (req, res, next) => {
  try {
    const {
      candidateId,
      candidateName,
      scriptId,
      scriptTitle,
      scriptContent,
      language,
      spokenTranscript,
      durationSeconds,
      targetWpm,
    } = req.body;

    const analysis = evaluateAnchorSpeech({
      scriptContent: scriptContent || '',
      spokenTranscript: spokenTranscript || '',
      durationSeconds: Number(durationSeconds) || 0,
      targetWpm: Number(targetWpm) || 130,
    });

    const videoUrl = req.file ? `/uploads/${req.file.filename}` : '';

    const saved = await evaluationsStore.create({
      candidateId: candidateId || '',
      candidateName: candidateName || 'Guest Anchor',
      scriptId: scriptId || '',
      scriptTitle: scriptTitle || 'Untitled Script',
      language: language || 'en',
      spokenTranscript: spokenTranscript || '',
      accuracy: analysis.accuracy,
      wpm: analysis.wpm,
      durationSeconds: Number(durationSeconds) || 0,
      overallScore: analysis.overallScore,
      matchedWords: analysis.matchedWords,
      totalWords: analysis.totalWords,
      omittedWords: analysis.omittedWords,
      extraWords: analysis.extraWords,
      feedback: analysis.feedback,
      videoUrl,
    });

    res.status(201).json({ ...saved, wordDiff: analysis.wordDiff });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await evaluationsStore.remove(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Evaluation not found' });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
