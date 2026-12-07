import { Router } from 'express';
import mongoose from 'mongoose';

const controlSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },
    isPlaying: { type: Boolean, default: false },
    speed: { type: Number, default: 45 },
    fontSize: { type: Number, default: 44 },
    mirrorX: { type: Boolean, default: false },
    mirrorY: { type: Boolean, default: false },
    scriptId: { type: String, default: '' },
    resetSeq: { type: Number, default: 0 },
    progress: { type: Number, default: 0 },
    deviceName: { type: String, default: '' },
    deviceSeenAt: { type: Number, default: 0 },
    externalMonitorName: { type: String, default: '' },
    externalMonitorSeenAt: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    updatedAtMs: { type: Number, default: () => Date.now() },
  },
  { timestamps: true }
);

const ControlState = mongoose.models.ControlState || mongoose.model('ControlState', controlSchema);

let memoryState = {
  isPlaying: false,
  speed: 45,
  fontSize: 44,
  mirrorX: false,
  mirrorY: false,
  scriptId: '',
  resetSeq: 0,
  progress: 0,
  deviceName: '',
  deviceSeenAt: 0,
  externalMonitorName: '',
  externalMonitorSeenAt: 0,
  version: 1,
  updatedAtMs: Date.now(),
};

const ALLOWED_FIELDS = [
  'isPlaying',
  'speed',
  'fontSize',
  'mirrorX',
  'mirrorY',
  'scriptId',
  'resetSeq',
  'progress',
  'deviceName',
  'deviceSeenAt',
  'externalMonitorName',
  'externalMonitorSeenAt',
];

const router = Router();

router.get('/', async (_req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      let doc = await ControlState.findOne({ key: 'default' }).lean();
      if (!doc) {
        doc = await ControlState.create({ key: 'default', ...memoryState });
      }
      return res.json(doc);
    }
  } catch {
    // fallback to memoryState
  }
  return res.json(memoryState);
});

router.post('/', async (req, res) => {
  const body = req.body || {};
  const patch = {};
  for (const field of ALLOWED_FIELDS) {
    if (body[field] !== undefined) {
      patch[field] = body[field];
    }
  }

  const now = Date.now();
  memoryState = {
    ...memoryState,
    ...patch,
    version: (memoryState.version || 0) + 1,
    updatedAtMs: now,
  };

  try {
    if (mongoose.connection.readyState === 1) {
      const updated = await ControlState.findOneAndUpdate(
        { key: 'default' },
        {
          $set: { key: 'default', ...patch, updatedAtMs: now },
          $inc: { version: 1 },
        },
        { upsert: true, new: true }
      ).lean();
      return res.json(updated);
    }
  } catch {
    // fallback to memoryState
  }
  return res.json(memoryState);
});

export default router;
