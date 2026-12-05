import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { Script } from '../models/Script.js';
import { Candidate } from '../models/Candidate.js';
import { Evaluation } from '../models/Evaluation.js';
import { SEED_SCRIPTS, SEED_CANDIDATES } from './seedData.js';

const DATA_DIR = process.env.VERCEL
  ? '/tmp/teleprompter-data'
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let useMongo = false;
let initPromise = null;

function ensureLocalDbFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const now = new Date().toISOString();
    const initial = {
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
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  }
}

function readLocalDb() {
  ensureLocalDbFile();
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

function writeLocalDb(data) {
  ensureLocalDbFile();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function initDatabase(mongoUri) {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (mongoUri) {
      try {
        await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2500 });
        useMongo = true;
        console.log('[DB] Connected to MongoDB:', mongoUri);

        const scriptCount = await Script.countDocuments();
        if (scriptCount === 0) {
          await Script.insertMany(SEED_SCRIPTS);
          console.log('[DB] Seeded default news scripts into MongoDB.');
        }
        const candidateCount = await Candidate.countDocuments();
        if (candidateCount === 0) {
          await Candidate.insertMany(SEED_CANDIDATES);
          console.log('[DB] Seeded default candidates into MongoDB.');
        }
        return { mode: 'mongodb' };
      } catch (err) {
        console.warn(
          `[DB] MongoDB unavailable (${err.message}). Using local JSON store at ${DB_FILE}`
        );
      }
    }
    useMongo = false;
    ensureLocalDbFile();
    return { mode: 'json-fallback' };
  })();
  return initPromise;
}

export function getDbMode() {
  return useMongo ? 'mongodb' : 'json-fallback';
}

function makeCollectionApi(model, key) {
  return {
    async list(filter = {}) {
      if (useMongo) {
        return model.find(filter).sort({ createdAt: -1 }).lean();
      }
      const db = readLocalDb();
      let items = [...db[key]];
      for (const [k, v] of Object.entries(filter)) {
        if (v !== undefined && v !== '') {
          items = items.filter((item) => item[k] === v);
        }
      }
      return items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    async getById(id) {
      if (useMongo) {
        return model.findById(id).lean();
      }
      const db = readLocalDb();
      return db[key].find((item) => item._id === id) || null;
    },

    async create(payload) {
      if (useMongo) {
        const doc = await model.create(payload);
        return doc.toObject();
      }
      const db = readLocalDb();
      const now = new Date().toISOString();
      const item = {
        _id: crypto.randomUUID(),
        ...payload,
        createdAt: now,
        updatedAt: now,
      };
      db[key].unshift(item);
      writeLocalDb(db);
      return item;
    },

    async update(id, payload) {
      if (useMongo) {
        return model
          .findByIdAndUpdate(id, payload, { new: true, runValidators: true })
          .lean();
      }
      const db = readLocalDb();
      const idx = db[key].findIndex((item) => item._id === id);
      if (idx === -1) return null;
      db[key][idx] = {
        ...db[key][idx],
        ...payload,
        _id: id,
        updatedAt: new Date().toISOString(),
      };
      writeLocalDb(db);
      return db[key][idx];
    },

    async remove(id) {
      if (useMongo) {
        return model.findByIdAndDelete(id).lean();
      }
      const db = readLocalDb();
      const idx = db[key].findIndex((item) => item._id === id);
      if (idx === -1) return null;
      const [removed] = db[key].splice(idx, 1);
      writeLocalDb(db);
      return removed;
    },
  };
}

export const scriptsStore = makeCollectionApi(Script, 'scripts');
export const candidatesStore = makeCollectionApi(Candidate, 'candidates');
export const evaluationsStore = makeCollectionApi(Evaluation, 'evaluations');
