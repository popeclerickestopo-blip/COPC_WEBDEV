// Demo mode: runs the same business rules as the Express API (shared/store.js) inside the
// browser and keeps the data in localStorage. Used when VITE_API_URL is not set, so the
// frontend works on Vercel and in Docker without a server.
import { createStore } from '../../shared/store.js';

const KEY = 'copc-demo-db-v1';
const SESSION = 'copc-demo-user';

const load = () => {
  try {
    const db = JSON.parse(localStorage.getItem(KEY));
    return db && Array.isArray(db.requests) && Array.isArray(db.users) ? db : null;
  } catch { return null; }
};
const persist = (db) => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full or blocked */ } };

let store;
try { store = createStore(load() || undefined, { onChange: persist }); } catch { store = createStore(undefined, { onChange: persist }); }

let actor = null;
try { const id = sessionStorage.getItem(SESSION); if (id) actor = { id }; } catch { /* ignore */ }
const remember = (id) => { try { if (id) sessionStorage.setItem(SESSION, id); else sessionStorage.removeItem(SESSION); } catch { /* ignore */ } };

// A short delay lets the screens show their loading states like they would with a real server.
const run = (fn) => new Promise((resolve, reject) => {
  setTimeout(() => {
    try { resolve(structuredClone(fn())); } catch (e) {
      if (e.status === 401 && actor) window.dispatchEvent(new Event('copc:unauthorized'));
      reject(e);
    }
  }, 60);
});
const act = (name) => (...args) => run(() => store[name](actor, ...args));

export default {
  login: (email, password) => run(() => {
    const u = store.login(email, password);
    actor = { id: u.id };
    remember(u.id);
    return u;
  }),
  logout: () => { actor = null; remember(null); return Promise.resolve(); },
  me: act('me'),
  catalog: act('catalog'),
  faculty: act('faculty'),
  users: act('users'),
  createUser: act('createUser'),
  updateUser: act('updateUser'),
  setProgramHead: act('setProgramHead'),
  requests: act('requests'),
  request: act('request'),
  assign: act('assign'),
  instruct: act('instruct'),
  checkDuplicates: act('checkDuplicates'),
  upload: act('upload'),
  openForReview: act('openForReview'),
  review: act('review'),
  assess: act('assess'),
  rows: act('rows'),
  activity: act('activity'),
  saveProgram: act('saveProgram'),
  saveArea: act('saveArea'),
  saveIndicator: act('saveIndicator'),
  saveFormat: act('saveFormat'),
  saveSemester: act('saveSemester'),
  importFiles: act('importFiles'),
  resetDemo: act('resetDemo'),
};
