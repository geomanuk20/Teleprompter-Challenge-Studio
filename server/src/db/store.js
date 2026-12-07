import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { Script } from '../models/Script.js';
import { Candidate } from '../models/Candidate.js';
import { Evaluation } from '../models/Evaluation.js';
import { SEED_SCRIPTS, SEED_CANDIDATES } from './seedData.js';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.NOW_REGION ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.cwd().startsWith('/var/task')
);

const DATA_DIR = IS_SERVERLESS
  ? '/tmp/teleprompter-data'
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let useMongo = false;
let initPromise = null;
let memoryDb = null;

function createSeededDb() {
  const now = new Date().toISOString();
  return {
    scripts: SEED_SCRIPTS.map((s) => ({
      _id: crypto.randomUUID(),
      ...s,
      createdAt: now,
      updatedAt: now,
    })),
    candidates: SEED_CANDIDATES.map((c) => ({
      _id: crypto.randomUUID(),
      ...c,
      createdAt: now,
      updatedAt: now,
    })),
    evaluations: [],
  };
}

function ensureLocalDbFile() {
  if (memoryDb) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = createSeededDb();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      memoryDb = initial;
    } else {
      memoryDb = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    }
  } catch (err) {
    console.warn('[DB] Falling back to in-memory store:', err.message);
    memoryDb = createSeededDb();
  }
}

function readLocalDb() {
  ensureLocalDbFile();
  try {
    if (fs.existsSync(DB_FILE)) {
      memoryDb = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    }
  } catch {
    // Keep memoryDb if disk read fails
  }
  return memoryDb;
}

function writeLocalDb(data) {
  memoryDb = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[DB] Could not persist to disk, kept in memory:', err.message);
  }
}

export function initDatabase(mongoUri) {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      if (mongoUri) {
        try {
          await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2500 });
          useMongo = true;
          console.log('[DB] Connected to MongoDB');

          const scriptCount = await Script.countDocuments();
          if (scriptCount === 0) {
            await Script.insertMany(SEED_SCRIPTS);
          }
          const candidateCount = await Candidate.countDocuments();
          if (candidateCount === 0) {
            await Candidate.insertMany(SEED_CANDIDATES);
          }
          return { mode: 'mongodb' };
        } catch (err) {
          console.warn(`[DB] MongoDB unavailable (${err.message}). Using fallback store.`);
        }
      }
      useMongo = false;
      ensureLocalDbFile();
      return { mode: 'json-fallback' };
    } catch (err) {
      console.warn('[DB] Init fallback error:', err.message);
      useMongo = false;
      memoryDb = memoryDb || createSeededDb();
      return { mode: 'memory-fallback' };
    }
  })();
  return initPromise;
}

export function getDbMode() {
  return useMongo ? 'mongodb' : 'json-fallback';
}

function isMongoReady() {
  return useMongo && mongoose.connection.readyState === 1;
}

function makeCollectionApi(model, key) {
  return {
    async list(filter = {}) {
      if (isMongoReady()) {
        try {
          return await model.find(filter).sort({ createdAt: -1 }).lean();
        } catch (err) {
          console.warn(`[DB] Mongo list failed (${err.message}); using local fallback.`);
        }
      }
      const db = readLocalDb();
      let items = [...(db[key] || [])];
      for (const [k, v] of Object.entries(filter)) {
        if (v !== undefined && v !== '') {
          items = items.filter((item) => item[k] === v);
        }
      }
      return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    async getById(id) {
      if (isMongoReady()) {
        try {
          return await model.findById(id).lean();
        } catch (err) {
          console.warn(`[DB] Mongo getById failed (${err.message}); using local fallback.`);
        }
      }
      const db = readLocalDb();
      return (db[key] || []).find((item) => item._id === id) || null;
    },

    async create(payload) {
      if (isMongoReady()) {
        try {
          const doc = await model.create(payload);
          return doc.toObject();
        } catch (err) {
          console.warn(`[DB] Mongo create failed (${err.message}); using local fallback.`);
        }
      }
      const db = readLocalDb();
      const now = new Date().toISOString();
      const item = {
        _id: crypto.randomUUID(),
        ...payload,
        createdAt: now,
        updatedAt: now,
      };
      db[key] = db[key] || [];
      db[key].unshift(item);
      writeLocalDb(db);
      return item;
    },

    async update(id, payload) {
      if (isMongoReady()) {
        try {
          return await model
            .findByIdAndUpdate(id, payload, { new: true, runValidators: true })
            .lean();
        } catch (err) {
          console.warn(`[DB] Mongo update failed (${err.message}); using local fallback.`);
        }
      }
      const db = readLocalDb();
      const list = db[key] || [];
      const idx = list.findIndex((item) => item._id === id);
      if (idx === -1) return null;
      list[idx] = {
        ...list[idx],
        ...payload,
        _id: id,
        updatedAt: new Date().toISOString(),
      };
      writeLocalDb(db);
      return list[idx];
    },

    async remove(id) {
      if (isMongoReady()) {
        try {
          return await model.findByIdAndDelete(id).lean();
        } catch (err) {
          console.warn(`[DB] Mongo remove failed (${err.message}); using local fallback.`);
        }
      }
      const db = readLocalDb();
      const list = db[key] || [];
      const idx = list.findIndex((item) => item._id === id);
      if (idx === -1) return null;
      const [removed] = list.splice(idx, 1);
      writeLocalDb(db);
      return removed;
    },
  };
}

export const scriptsStore = makeCollectionApi(Script, 'scripts');
export const candidatesStore = makeCollectionApi(Candidate, 'candidates');
export const evaluationsStore = makeCollectionApi(Evaluation, 'evaluations');
