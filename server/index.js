// Express API for the COPC Monitoring System.
// All business rules live in ../shared/store.js (the same code the browser demo mode runs).
// Data is kept in memory and saved to server/data/db.json so it survives a restart.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { createStore, ApiError } from '../shared/store.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4000;
const DATA_FILE = process.env.DATA_FILE || path.join(here, 'data', 'db.json');
const IDLE_MS = 15 * 60 * 1000; // FR-AUTH-003: end an inactive session

// ----- storage -----
let saved = null;
try { saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { /* first run: use the sample data */ }
let timer = null;
const save = (db) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(db));
    } catch (e) { console.error('Could not save data:', e.message); }
  }, 200);
};
const store = createStore(saved, { onChange: save });

// ----- sessions -----
const sessions = new Map(); // token -> { userId, last }
const sweep = setInterval(() => {
  for (const [t, s] of sessions) if (Date.now() - s.last > IDLE_MS) sessions.delete(t);
}, 60 * 1000);
sweep.unref();

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const s = sessions.get(token);
  if (!s || Date.now() - s.last > IDLE_MS) {
    sessions.delete(token);
    return res.status(401).json({ message: 'Your session has ended. Please sign in again.' });
  }
  s.last = Date.now();
  req.token = token;
  req.actor = { id: s.userId };
  next();
}

// ----- app -----
const app = express();
const origins = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true;
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '6mb' }));

const route = (fn) => (req, res, next) => {
  try { res.json(fn(req)); } catch (e) { next(e); }
};
const api = express.Router();

api.get('/health', (req, res) => res.json({ ok: true }));
api.post('/auth/login', route((req) => {
  const u = store.login(req.body?.email, req.body?.password);
  const token = crypto.randomUUID();
  sessions.set(token, { userId: u.id, last: Date.now() });
  return { token, user: u };
}));

api.use(auth);
api.post('/auth/logout', route((req) => { sessions.delete(req.token); return { ok: true }; }));
api.get('/me', route((req) => store.me(req.actor)));
api.get('/catalog', route((req) => store.catalog(req.actor)));
api.get('/faculty', route((req) => store.faculty(req.actor)));

api.get('/users', route((req) => store.users(req.actor)));
api.post('/users', route((req) => store.createUser(req.actor, req.body)));
api.patch('/users/:id', route((req) => store.updateUser(req.actor, req.params.id, req.body)));
api.put('/programs/:id/head', route((req) => store.setProgramHead(req.actor, req.params.id, req.body?.userId || null)));

api.get('/requests', route((req) => store.requests(req.actor, req.query)));
api.get('/requests/:id', route((req) => store.request(req.actor, req.params.id)));
api.post('/requests', route((req) => store.assign(req.actor, req.body)));
api.post('/requests/:id/instruction', route((req) => store.instruct(req.actor, req.params.id, req.body?.text)));
api.post('/requests/:id/files/check', route((req) => store.checkDuplicates(req.actor, req.params.id, req.body?.files)));
api.post('/requests/:id/files', route((req) => store.upload(req.actor, req.params.id, req.body)));
api.post('/requests/:id/open', route((req) => store.openForReview(req.actor, req.params.id)));
api.post('/requests/:id/review', route((req) => store.review(req.actor, req.params.id, req.body)));
api.post('/requests/:id/assessment', route((req) => store.assess(req.actor, req.params.id, req.body)));
api.get('/rows', route((req) => store.rows(req.actor, req.query)));
api.get('/activity', route((req) => store.activity(req.actor, { ...req.query, limit: Number(req.query.limit) || 8 })));

api.post('/programs', route((req) => store.saveProgram(req.actor, req.body)));
api.put('/programs/:id', route((req) => store.saveProgram(req.actor, { ...req.body, id: req.params.id })));
api.post('/areas', route((req) => store.saveArea(req.actor, req.body)));
api.put('/areas/:id', route((req) => store.saveArea(req.actor, { ...req.body, id: req.params.id })));
api.post('/indicators', route((req) => store.saveIndicator(req.actor, req.body)));
api.put('/indicators/:id', route((req) => store.saveIndicator(req.actor, { ...req.body, id: req.params.id })));
api.post('/formats', route((req) => store.saveFormat(req.actor, req.body)));
api.put('/formats/:id', route((req) => store.saveFormat(req.actor, { ...req.body, id: req.params.id })));
api.post('/semesters', route((req) => store.saveSemester(req.actor, req.body)));
api.put('/semesters/:id', route((req) => store.saveSemester(req.actor, { ...req.body, id: req.params.id })));
api.post('/import', route((req) => store.importFiles(req.actor, req.body)));
api.post('/demo/reset', route((req) => store.resetDemo(req.actor)));

app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ message: 'That API route does not exist.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ApiError) return res.status(err.status).json({ message: err.message, rejected: err.rejected });
  if (err?.type === 'entity.too.large') return res.status(413).json({ message: 'The upload is too large.' });
  if (err instanceof SyntaxError) return res.status(400).json({ message: 'The request body is not valid JSON.' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server. Try again.' });
});

app.listen(PORT, () => console.log(`COPC API listening on http://localhost:${PORT}/api`));
