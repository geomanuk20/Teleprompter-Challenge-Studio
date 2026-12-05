const API_BASE = '/api';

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

  // Scripts
  getScripts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/scripts${qs ? `?${qs}` : ''}`);
  },
  createScript: (data) => request('/scripts', { method: 'POST', body: JSON.stringify(data) }),
  updateScript: (id, data) => request(`/scripts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteScript: (id) => request(`/scripts/${id}`, { method: 'DELETE' }),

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
};
