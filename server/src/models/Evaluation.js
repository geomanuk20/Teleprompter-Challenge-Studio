import mongoose from 'mongoose';

const evaluationSchema = new mongoose.Schema(
  {
    candidateId: { type: String, default: '' },
    candidateName: { type: String, default: 'Guest Anchor' },
    scriptId: { type: String, default: '' },
    scriptTitle: { type: String, required: true },
    language: { type: String, default: 'en' },
    spokenTranscript: { type: String, default: '' },
    accuracy: { type: Number, default: 0 },
    wpm: { type: Number, default: 0 },
    durationSeconds: { type: Number, default: 0 },
    overallScore: { type: Number, default: 0 },
    matchedWords: { type: Number, default: 0 },
    totalWords: { type: Number, default: 0 },
    omittedWords: { type: Number, default: 0 },
    extraWords: { type: Number, default: 0 },
    feedback: { type: String, default: '' },
    videoUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Evaluation = mongoose.model('Evaluation', evaluationSchema);
