import mongoose from 'mongoose';

const scriptSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Breaking News', 'Prime Time', 'Weather', 'Sports', 'Tech', 'General'],
      default: 'Breaking News',
    },
    language: {
      type: String,
      enum: ['ml', 'en', 'bilingual'],
      default: 'en',
    },
    content: { type: String, required: true },
    estimatedWpm: { type: Number, default: 130 },
    author: { type: String, default: 'Newsroom Desk' },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

export const Script = mongoose.model('Script', scriptSchema);
