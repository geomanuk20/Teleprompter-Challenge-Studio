const API_BASE = '/api';
const LOCAL_SCRIPTS_KEY = 'teleprompter_scripts_v1';

const DEFAULT_LOCAL_SCRIPTS = [
  {
    _id: 'local-ml-1',
    title: 'Ananya Nair',
    author: 'Ananya Nair',
    category: 'Prime Time',
    language: 'ml',
    estimatedWpm: 115,
    content: `നമസ്കാരം, പ്രധാന വാർത്തകളിലേക്ക് സ്വാഗതം.

സംസ്ഥാനത്ത് വരും ദിവസങ്ങളിൽ ശക്തമായ മഴയ്ക്ക് സാധ്യതയുണ്ടെന്ന് കേന്ദ്ര കാലാവസ്ഥാ വകുപ്പ് അറിയിച്ചു. തിരുവനന്തപുരം, കൊല്ലം, പത്തനംതിട്ട, ഇടുക്കി ജില്ലകളിൽ യെല്ലോ അലർട്ട് പ്രഖ്യാപിച്ചിട്ടുണ്ട്.

അതേസമയം, കൊച്ചി മെട്രോയുടെ രണ്ടാം ഘട്ട വികസന പ്രവർത്തനങ്ങൾ വേഗത്തിൽ പുരോഗമിക്കുകയാണ്. ഇൻഫോപാർക്കിലേക്കുള്ള പാതയുടെ നിർമ്മാണം അടുത്ത വർഷം പൂർത്തിയാകുമെന്ന് അധികൃതർ വ്യക്തമാക്കി.`,
  },
  {
    _id: 'local-en-1',
    title: 'Rohan Menon',
    author: 'Rohan Menon',
    category: 'Tech',
    language: 'en',
    estimatedWpm: 135,
    content: `Good evening and welcome to the Evening News Hour.

Breaking news from the Global Technology Summit today: leading research labs unveiled next-generation real-time speech translation models capable of supporting regional languages with studio-grade accuracy.

[PAUSE 2s]

Stay with us as our correspondent joins live from the summit floor right after this brief break.`,
  },
];

function readLocalScripts() {
  try {
    const raw = localStorage.getItem(LOCAL_SCRIPTS_KEY);
    if (raw) return JSON.parse(raw);
    localStorage.setItem(LOCAL_SCRIPTS_KEY, JSON.stringify(DEFAULT_LOCAL_SCRIPTS));
    return [...DEFAULT_LOCAL_SCRIPTS];
  } catch {
    return [...DEFAULT_LOCAL_SCRIPTS];
  }
}

function writeLocalScripts(list) {
  try {
    localStorage.setItem(LOCAL_SCRIPTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status} ${res.statusText}`.trim() }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),

  // Scripts (MongoDB when connected, with persistent localStorage mirror/fallback)
  getScripts: async (params = {}) => {
    try {
      const qs = new URLSearchParams(params).toString();
      const [health, remote] = await Promise.all([
        request('/health').catch(() => ({ dbMode: 'unknown' })),
        request(`/scripts${qs ? `?${qs}` : ''}`),
      ]);
      if (health.dbMode === 'mongodb') {
        writeLocalScripts(remote);
        return remote;
      }
      // On ephemeral serverless fallback, merge remote with localStorage so added scripts never disappear
      const local = readLocalScripts();
      const seen = new Set(local.map((s) => s._id));
      const merged = [...local];
      for (const item of remote) {
        if (!seen.has(item._id)) merged.push(item);
      }
      writeLocalScripts(merged);
      return merged;
    } catch {
      return readLocalScripts();
    }
  },
  createScript: async (data) => {
    let created;
    try {
      created = await request('/scripts', { method: 'POST', body: JSON.stringify(data) });
    } catch {
      created = {
        _id: `local-${Date.now()}`,
        ...data,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    const list = readLocalScripts();
    const filtered = list.filter((s) => s._id !== created._id);
    filtered.unshift(created);
    writeLocalScripts(filtered);
    return created;
  },
  updateScript: async (id, data) => {
    let updated;
    try {
      updated = await request(`/scripts/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    } catch {
      updated = { ...data, _id: id, updatedAt: new Date().toISOString() };
    }
    const list = readLocalScripts();
    const idx = list.findIndex((s) => s._id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...updated, _id: id };
    } else {
      list.unshift(updated);
    }
    writeLocalScripts(list);
    return updated;
  },
  deleteScript: async (id) => {
    try {
      await request(`/scripts/${id}`, { method: 'DELETE' });
    } catch {
      // ignore remote delete failure and delete locally
    }
    const list = readLocalScripts().filter((s) => s._id !== id);
    writeLocalScripts(list);
    return { deleted: true, id };
  },

  // Candidates
  getCandidates: () => request('/candidates'),
  createCandidate: (data) => request('/candidates', { method: 'POST', body: JSON.stringify(data) }),
  updateCandidate: (id, data) =>
    request(`/candidates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCandidate: (id) => request(`/candidates/${id}`, { method: 'DELETE' }),

  // Evaluations
  getEvaluations: (candidateId = '') =>
    request(`/evaluations${candidateId ? `?candidateId=${encodeURIComponent(candidateId)}` : ''}`),
  analyzeSpeech: (data) =>
    request('/evaluations/analyze', { method: 'POST', body: JSON.stringify(data) }),
  saveEvaluation: (formData) =>
    request('/evaluations', { method: 'POST', body: formData }),
  deleteEvaluation: (id) => request(`/evaluations/${id}`, { method: 'DELETE' }),

  // Admin Remote Control State
  getControlState: async () => {
    try {
      return await request('/control');
    } catch {
      try {
        const raw = localStorage.getItem('teleprompter_control_v1');
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }
  },
  updateControlState: async (patch) => {
    const next = { ...patch, updatedAtMs: Date.now() };
    try {
      const prevRaw = localStorage.getItem('teleprompter_control_v1');
      const prev = prevRaw ? JSON.parse(prevRaw) : {};
      const merged = { ...prev, ...next };
      localStorage.setItem('teleprompter_control_v1', JSON.stringify(merged));
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('teleprompter_control');
        ch.postMessage(merged);
        ch.close();
      }
    } catch {
      // ignore
    }
    try {
      return await request('/control', { method: 'POST', body: JSON.stringify(next) });
    } catch {
      return next;
    }
  },
};
