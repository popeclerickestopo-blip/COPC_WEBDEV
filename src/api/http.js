// Talks to the Express API (server/). Used when VITE_API_URL is set.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'copc-token';

class HttpError extends Error {
  constructor(status, message, rejected) {
    super(message);
    this.status = status;
    this.rejected = rejected;
  }
}

const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } };
const setToken = (v) => {
  try { if (v) sessionStorage.setItem(TOKEN_KEY, v); else sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
};

async function call(method, path, body) {
  const token = getToken();
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new HttpError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('copc:unauthorized'));
    throw new HttpError(res.status, data?.message || 'Something went wrong. Try again.', data?.rejected);
  }
  return data;
}

const qs = (o = {}) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export default {
  async login(email, password) {
    const d = await call('POST', '/auth/login', { email, password });
    setToken(d.token);
    return d.user;
  },
  async logout() {
    try { await call('POST', '/auth/logout'); } finally { setToken(null); }
  },
  me: () => (getToken() ? call('GET', '/me') : Promise.reject(new HttpError(401, 'Not signed in.'))),
  catalog: () => call('GET', '/catalog'),
  faculty: () => call('GET', '/faculty'),
  users: () => call('GET', '/users'),
  createUser: (p) => call('POST', '/users', p),
  updateUser: (id, p) => call('PATCH', `/users/${id}`, p),
  setProgramHead: (programId, userId) => call('PUT', `/programs/${programId}/head`, { userId }),
  requests: (f) => call('GET', `/requests${qs(f)}`),
  request: (id) => call('GET', `/requests/${id}`),
  assign: (p) => call('POST', '/requests', p),
  instruct: (id, text) => call('POST', `/requests/${id}/instruction`, { text }),
  checkDuplicates: (id, files) => call('POST', `/requests/${id}/files/check`, { files }),
  upload: (id, p) => call('POST', `/requests/${id}/files`, p),
  openForReview: (id) => call('POST', `/requests/${id}/open`),
  review: (id, p) => call('POST', `/requests/${id}/review`, p),
  assess: (id, p) => call('POST', `/requests/${id}/assessment`, p),
  rows: (f) => call('GET', `/rows${qs(f)}`),
  activity: (f) => call('GET', `/activity${qs(f)}`),
  saveProgram: (p) => (p.id ? call('PUT', `/programs/${p.id}`, p) : call('POST', '/programs', p)),
  saveArea: (p) => (p.id ? call('PUT', `/areas/${p.id}`, p) : call('POST', '/areas', p)),
  saveIndicator: (p) => (p.id ? call('PUT', `/indicators/${p.id}`, p) : call('POST', '/indicators', p)),
  saveFormat: (p) => (p.id ? call('PUT', `/formats/${p.id}`, p) : call('POST', '/formats', p)),
  saveSemester: (p) => (p.id ? call('PUT', `/semesters/${p.id}`, p) : call('POST', '/semesters', p)),
  importFiles: (p) => call('POST', '/import', p),
  resetDemo: () => call('POST', '/demo/reset'),
};
