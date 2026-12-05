import mongoose from 'mongoose';

const candidateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    preferredLanguage: {
      type: String,
      enum: ['ml', 'en', 'bilingual'],
      default: 'ml',
    },
    experienceLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Pro Anchor'],
      default: 'Intermediate',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Candidate = mongoose.model('Candidate', candidateSchema);
