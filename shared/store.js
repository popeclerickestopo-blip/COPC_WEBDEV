// Business rules of the COPC Monitoring System (SRS v0.3).
// The Express API (server/) and the in-browser demo mode (src/api/local.js) both run this
// same code, so the rules cannot drift apart. Every method takes the acting user first.

import { buildSeed, DEMO_START } from './seed.js';

export class ApiError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    Object.assign(this, extra);
  }
}
const fail = (status, message, extra) => { throw new ApiError(status, message, extra); };

export const REVIEW = ['Not reviewed', 'Under review', 'Evidence accepted', 'Evidence returned'];
export const ASSESSMENT = ['Not assessed', 'Satisfied', 'Partially satisfied', 'Not satisfied'];
// FR-STAT-002: only these review changes are accepted.
export const REVIEW_TRANSITIONS = {
  'Not reviewed': ['Under review'],
  'Under review': ['Evidence accepted', 'Evidence returned'],
  'Evidence accepted': ['Not reviewed'],
  'Evidence returned': ['Not reviewed'],
};
export const ROLES = ['faculty', 'head', 'coordinator'];
export const ALLOWED_EXT = ['jpg', 'jpeg', 'png', 'pdf', 'docx', 'xlsx'];
export const IMAGE_EXT = ['jpg', 'jpeg', 'png'];
export const MAX_BYTES = 10 * 1024 * 1024;
export const DUP_DISTANCE = 5; // max differing bits of the 64-bit picture hash

export function hamming(a, b) {
  if (!a || !b) return 64;
  let x = BigInt('0x' + a) ^ BigInt('0x' + b);
  let n = 0;
  while (x) { n += Number(x & 1n); x >>= 1n; }
  return n;
}
export const byNo = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });

const currentFiles = (r) => r.files.filter((f) => f.docStatus !== 'Superseded');
const pub = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.status, programId: u.programId ?? null });

export function createStore(initial, { onChange } = {}) {
  const db = initial ? structuredClone(initial) : buildSeed();
  db.meta ||= { last: null, seq: 1000 };
  let startedAt = Date.now();
  let base = Math.max(new Date(DEMO_START).getTime(), db.meta.last ? new Date(db.meta.last).getTime() : 0);
  const now = () => {
    const t = new Date(base + (Date.now() - startedAt)).toISOString();
    db.meta.last = t;
    return t;
  };
  const today = () => now().slice(0, 10);
  const nextId = (p) => `${p}-${++db.meta.seq}`;
  const commit = () => { if (onChange) onChange(db); };

  const user = (id) => db.users.find((u) => u.id === id);
  const semesterOf = (id) => db.semesters.find((s) => s.id === id);
  const currentSemester = () => db.semesters.find((s) => s.current) || db.semesters[0];
  const indicatorOf = (r) => db.indicators.find((i) => i.id === r.indicatorId);
  const programIdOf = (r) => indicatorOf(r).programId;
  const formatOf = (r) => db.formats.find((f) => f.id === db.evidenceItems.find((e) => e.id === r.evidenceItemId)?.formatId);
  const reqById = (id) => db.requests.find((r) => r.id === id) || fail(404, 'Request not found.');

  const A = (actor) => {
    const u = actor && user(actor.id);
    if (!u || u.status !== 'Active') fail(401, 'Please sign in again.');
    return u;
  };
  const need = (me, ...roles) => { if (!roles.includes(me.role)) fail(403, 'Your role is not allowed to do this.'); };
  const canSee = (me, r) =>
    me.role === 'coordinator' || (me.role === 'head' ? programIdOf(r) === me.programId : r.facultyId === me.id);
  const assertSee = (me, r) => { if (!canSee(me, r)) fail(403, 'You cannot open this request.'); };
  const assertOpen = (r) => {
    if (semesterOf(r.semesterId)?.status === 'Closed') fail(409, 'This semester is closed. Its records are read-only.');
  };

  const docState = (r) => {
    const c = currentFiles(r);
    if (!c.length) return 'Not submitted';
    return c.some((f) => f.docStatus === 'Resubmitted') ? 'Resubmitted' : 'Submitted';
  };
  const overdue = (r) => !!r.dueDate && r.dueDate < today() && currentFiles(r).length === 0;
  // One bucket per indicator, used by every count in the system.
  const bucket = (r) => {
    if (!r || currentFiles(r).length === 0) return 'Not submitted';
    if (r.review === 'Evidence returned') return 'Returned';
    if (r.assessment !== 'Not assessed') return 'Assessed';
    return 'Under review';
  };
  const log = (r, userId, field, from, to, remark = '') =>
    r.history.push({ id: nextId('h'), at: now(), userId, field, from, to, remark });
  const setReview = (r, userId, to, remark = '') => {
    if (!REVIEW_TRANSITIONS[r.review]?.includes(to)) fail(409, `The review cannot change from "${r.review}" to "${to}".`);
    log(r, userId, 'Evidence review', r.review, to, remark);
    r.review = to;
  };

  function view(r) {
    const ind = indicatorOf(r);
    const area = db.areas.find((a) => a.id === ind.areaId);
    const prog = db.programs.find((p) => p.id === ind.programId);
    const ev = db.evidenceItems.find((e) => e.id === r.evidenceItemId);
    const fac = r.facultyId ? user(r.facultyId) : null;
    const last = [...r.history.map((h) => h.at), ...r.files.map((f) => f.uploadedAt)].sort().pop() || r.assignedAt;
    const cur = currentFiles(r);
    return {
      id: r.id, indicatorId: ind.id, indicatorNo: ind.no, indicatorName: ind.name,
      areaId: area.id, areaNo: area.no, areaName: area.name, programId: prog.id, programName: prog.name,
      semesterId: r.semesterId, evidenceName: ev?.name || ind.name, formatId: ev?.formatId || null,
      facultyId: r.facultyId, facultyName: fac?.name || null, facultyActive: fac ? fac.status === 'Active' : null,
      dueDate: r.dueDate, assignedAt: r.assignedAt, review: r.review, assessment: r.assessment,
      docState: docState(r), bucket: bucket(r), overdue: overdue(r),
      fileCount: cur.length, totalFiles: r.files.length, lastUpdate: last,
      submittedAt: cur.map((f) => f.uploadedAt).sort()[0] || null,
      hasDuplicate: cur.some((f) => f.duplicate),
      instructions: r.instructions,
      remarks: r.remarks.map((m) => ({ ...m, byName: user(m.byId)?.name || 'Unknown' })),
    };
  }

  function detail(r, me) {
    const v = view(r);
    const sem = semesterOf(r.semesterId);
    const ind = indicatorOf(r);
    return {
      ...v,
      requirementText: `Provide "${v.evidenceName}" for indicator ${ind.no}, ${ind.name}, of ${v.programName}, in the required format.`,
      format: structuredClone(formatOf(r) || null),
      files: [...r.files].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt) || b.version - a.version)
        .map((f) => ({ ...f, uploadedByName: user(f.uploadedById)?.name || 'Unknown' })),
      history: [...r.history].sort((a, b) => b.at.localeCompare(a.at)).map((h) => ({ ...h, userName: user(h.userId)?.name || 'System' })),
      semester: { id: sem.id, label: sem.label, status: sem.status },
      canEdit: sem.status === 'Open',
      viewerId: me.id,
    };
  }

  function knownHashes(indicatorId) {
    return db.requests.filter((x) => x.indicatorId === indicatorId).flatMap((x) => x.files).filter((f) => f.hash);
  }
  function findDuplicates(indicatorId, files) {
    const known = knownHashes(indicatorId);
    const seen = [];
    return files.map((f) => {
      let dup = null;
      if (f.hash) {
        const m = [...known, ...seen].find((k) => hamming(k.hash, f.hash) <= DUP_DISTANCE);
        if (m) dup = m.name;
        seen.push({ name: f.name, hash: f.hash });
      }
      return { name: f.name, duplicateOf: dup };
    });
  }

  const checkText = (v, label, min = 1) => {
    const s = String(v ?? '').trim();
    if (s.length < min) fail(422, `${label} is required.`);
    return s;
  };

  const api = {
    // ---------- access ----------
    login(email, password) {
      const e = String(email || '').trim().toLowerCase();
      const u = db.users.find((x) => x.email.toLowerCase() === e);
      if (!e || !password) fail(422, 'Enter your university email and password.');
      if (!u || u.password !== password) fail(401, 'The email or password is not correct. Check them and try again.');
      if (u.status !== 'Active') fail(403, 'This account is inactive. Ask the COPC Coordinator to activate it.');
      return pub(u);
    },
    me(actor) { return pub(A(actor)); },

    // ---------- reference data ----------
    catalog(actor) {
      const me = A(actor);
      const programs = me.role === 'head' ? db.programs.filter((p) => p.id === me.programId) : db.programs;
      const ids = new Set(programs.map((p) => p.id));
      return structuredClone({
        programs: programs.map((p) => ({ ...p, headName: user(p.headId)?.name || null })),
        areas: db.areas.filter((a) => ids.has(a.programId)),
        indicators: db.indicators.filter((i) => ids.has(i.programId)),
        evidenceItems: db.evidenceItems.filter((e) => ids.has(db.indicators.find((i) => i.id === e.indicatorId)?.programId)),
        formats: db.formats,
        semesters: db.semesters,
        today: today(),
      });
    },
    faculty(actor) {
      need(A(actor), 'head', 'coordinator');
      return db.users.filter((u) => u.role === 'faculty' && u.status === 'Active').map(pub);
    },

    // ---------- requests ----------
    requests(actor, { semesterId, programId } = {}) {
      const me = A(actor);
      const sem = semesterId || currentSemester().id;
      return db.requests
        .filter((r) => r.semesterId === sem && canSee(me, r) && (!programId || programIdOf(r) === programId))
        .map(view)
        .sort((a, b) => byNo(a.indicatorNo, b.indicatorNo));
    },
    request(actor, id) {
      const me = A(actor);
      const r = reqById(id);
      assertSee(me, r);
      return detail(r, me);
    },
    rows(actor, { programId, semesterId } = {}) {
      const me = A(actor);
      need(me, 'head', 'coordinator');
      const pid = me.role === 'head' ? me.programId : programId;
      if (!pid) fail(422, me.role === 'head' ? 'No program is assigned to you yet. Ask the COPC Coordinator.' : 'Choose a program.');
      const sem = semesterId || currentSemester().id;
      return db.indicators.filter((i) => i.programId === pid).sort((a, b) => byNo(a.no, b.no)).map((i) => {
        const r = db.requests.find((x) => x.indicatorId === i.id && x.semesterId === sem);
        const ev = db.evidenceItems.find((e) => e.indicatorId === i.id);
        return {
          indicator: { id: i.id, no: i.no, name: i.name, areaId: i.areaId },
          evidenceItem: ev ? { id: ev.id, name: ev.name, formatId: ev.formatId } : null,
          request: r ? view(r) : null,
          bucket: bucket(r),
        };
      });
    },
    activity(actor, { programId, semesterId, limit = 8 } = {}) {
      const me = A(actor);
      need(me, 'head', 'coordinator');
      const pid = me.role === 'head' ? me.programId : programId;
      const sem = semesterId || currentSemester().id;
      const items = [];
      for (const r of db.requests) {
        if (r.semesterId !== sem || !canSee(me, r) || (pid && programIdOf(r) !== pid)) continue;
        for (const h of r.history) {
          items.push({ ...h, requestId: r.id, indicatorNo: indicatorOf(r).no, userName: user(h.userId)?.name || 'System' });
        }
      }
      return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
    },

    // FR-RQST-001: the Program Head assigns an evidence request with a responsible person and due date.
    assign(actor, p = {}) {
      const me = A(actor);
      need(me, 'head');
      const ind = db.indicators.find((i) => i.id === p.indicatorId) || fail(422, 'Choose an indicator.');
      if (ind.programId !== me.programId) fail(403, 'You can only assign requests in your own program.');
      const sem = semesterOf(p.semesterId || currentSemester().id) || fail(422, 'Choose a semester.');
      if (sem.status === 'Closed') fail(409, 'This semester is closed. Its records are read-only.');
      const fac = user(p.facultyId);
      if (!fac || fac.role !== 'faculty') fail(422, 'Choose the responsible faculty member.');
      if (fac.status !== 'Active') fail(422, 'That faculty member is inactive. Choose an active account.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.dueDate || ''))) fail(422, 'Choose a due date.');
      let r = db.requests.find((x) => x.indicatorId === ind.id && x.semesterId === sem.id);
      const ev = db.evidenceItems.find((e) => e.indicatorId === ind.id);
      if (!r) {
        r = {
          id: nextId('r'), indicatorId: ind.id, semesterId: sem.id, evidenceItemId: ev?.id || null, facultyId: null, dueDate: null,
          assignedAt: null, instructions: '', review: 'Not reviewed', assessment: 'Not assessed', files: [], remarks: [], history: [],
        };
        db.requests.push(r);
      }
      r.facultyId = fac.id;
      r.dueDate = p.dueDate;
      r.assignedAt = now();
      r.instructions = String(p.instructions || '').trim();
      log(r, me.id, 'Assignment', '', `Assigned to ${fac.name}, due ${p.dueDate}`, r.instructions);
      commit();
      return detail(r, me);
    },
    // FR-REM-002
    instruct(actor, id, text) {
      const me = A(actor);
      need(me, 'head');
      const r = reqById(id);
      assertSee(me, r);
      assertOpen(r);
      if (r.review !== 'Evidence returned') fail(422, 'A correction instruction can only be added to evidence that was returned.');
      const t = checkText(text, 'The correction instruction');
      r.remarks.push({ id: nextId('m'), kind: 'correction', byId: me.id, role: 'head', text: t, at: now() });
      commit();
      return detail(r, me);
    },

    // ---------- evidence ----------
    // FR-DOC-005: warn about a possible duplicate picture, never reject it.
    checkDuplicates(actor, id, files = []) {
      const me = A(actor);
      need(me, 'faculty', 'coordinator');
      const r = reqById(id);
      assertSee(me, r);
      return findDuplicates(r.indicatorId, files);
    },
    // FR-DOC-003 to 007, FR-RQST-004
    upload(actor, id, payload = {}) {
      const me = A(actor);
      need(me, 'faculty', 'coordinator');
      const r = reqById(id);
      if (me.role === 'faculty' && r.facultyId !== me.id) fail(403, 'You can only upload evidence to requests assigned to you.');
      assertOpen(r);
      const incoming = Array.isArray(payload.files) ? payload.files : [];
      if (!incoming.length) fail(422, 'Choose at least one picture or file to upload.');
      const rejected = [];
      const ok = [];
      for (const f of incoming) {
        const name = String(f.name || '').trim();
        const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
        const size = Number(f.size) || 0;
        if (!ALLOWED_EXT.includes(ext)) rejected.push({ name: name || '(no name)', reason: `File type ".${ext || '?'}" is not allowed. Use JPG, PNG, PDF, DOCX or XLSX.` });
        else if (size <= 0) rejected.push({ name, reason: 'The file is empty.' });
        else if (size > MAX_BYTES) rejected.push({ name, reason: `The file is larger than ${MAX_BYTES / 1048576} MB.` });
        else {
          const img = IMAGE_EXT.includes(ext);
          ok.push({
            name, ext, size, hash: img && typeof f.hash === 'string' && /^[0-9a-f]{16}$/.test(f.hash) ? f.hash : null,
            thumb: img && typeof f.thumb === 'string' && f.thumb.length < 80000 ? f.thumb : null,
          });
        }
      }
      if (!ok.length) fail(422, rejected.map((x) => `${x.name}: ${x.reason}`).join(' '), { rejected });

      const dups = findDuplicates(r.indicatorId, ok);
      const had = r.files.length > 0;
      const prev = currentFiles(r);
      const version = Math.max(0, ...r.files.map((f) => f.version)) + 1;
      const status = had ? 'Resubmitted' : 'Submitted';
      for (const f of prev) {
        log(r, me.id, 'Document', f.docStatus, 'Superseded', `${f.name}, replaced by version ${version}`);
        f.docStatus = 'Superseded';
      }
      ok.forEach((f, i) => {
        r.files.push({
          id: nextId('f'), name: f.name, ext: f.ext, size: f.size, version, docStatus: status, uploadedAt: now(),
          uploadedById: me.id, hash: f.hash, thumb: f.thumb, duplicate: !!dups[i].duplicateOf, duplicateOf: dups[i].duplicateOf,
        });
      });
      const nd = dups.filter((d) => d.duplicateOf).length;
      log(r, me.id, 'Document', had ? 'Superseded' : 'Not submitted', status,
        `${ok.length} file${ok.length > 1 ? 's' : ''}, version ${version}${nd ? `, ${nd} possible duplicate` : ''}`);
      // FR-STAT-004: a new version sends accepted or returned evidence back to Not reviewed.
      if (r.review === 'Evidence accepted' || r.review === 'Evidence returned') {
        const wasAccepted = r.review === 'Evidence accepted';
        setReview(r, me.id, 'Not reviewed', 'A new version was uploaded.');
        if (wasAccepted && r.assessment !== 'Not assessed') {
          log(r, me.id, 'Internal assessment', r.assessment, 'Not assessed', 'A new version was uploaded.');
          r.assessment = 'Not assessed';
        }
      }
      commit();
      return { request: detail(r, me), rejected };
    },

    // ---------- review and assessment ----------
    // FR-REV-002: opening the evidence sets Under review.
    openForReview(actor, id) {
      const me = A(actor);
      need(me, 'coordinator');
      const r = reqById(id);
      if (r.review === 'Not reviewed' && currentFiles(r).length && semesterOf(r.semesterId).status === 'Open') {
        setReview(r, me.id, 'Under review');
        commit();
      }
      return detail(r, me);
    },
    // FR-REV-003, FR-REV-004, FR-REM-001
    review(actor, id, p = {}) {
      const me = A(actor);
      need(me, 'coordinator');
      const r = reqById(id);
      assertOpen(r);
      if (!currentFiles(r).length) fail(409, 'There is no submitted evidence to review.');
      if (r.review === 'Not reviewed') setReview(r, me.id, 'Under review');
      if (p.decision === 'accept') {
        if (!(p.complete === true && p.formatOk === true)) {
          fail(422, 'Accept only evidence that is complete and in the required format. Otherwise return it with a remark.');
        }
        setReview(r, me.id, 'Evidence accepted', String(p.remark || '').trim());
      } else if (p.decision === 'return') {
        const text = String(p.remark || '').trim();
        if (text.length < 3) fail(422, 'Write a remark that says what is missing, incomplete or incorrect.');
        r.remarks.push({ id: nextId('m'), kind: 'review', byId: me.id, role: 'coordinator', text, at: now() });
        setReview(r, me.id, 'Evidence returned', text);
      } else fail(422, 'Choose Accept evidence or Return with remarks.');
      commit();
      return detail(r, me);
    },
    // FR-ASM-001, FR-ASM-002
    assess(actor, id, p = {}) {
      const me = A(actor);
      need(me, 'coordinator');
      const r = reqById(id);
      assertOpen(r);
      if (!ASSESSMENT.includes(p.value)) fail(422, 'Choose Satisfied, Partially satisfied or Not satisfied.');
      if (p.value !== 'Not assessed' && r.review !== 'Evidence accepted') {
        fail(422, 'Set the internal assessment only after the evidence is accepted.');
      }
      if (p.value !== r.assessment) {
        log(r, me.id, 'Internal assessment', r.assessment, p.value, String(p.remark || '').trim());
        r.assessment = p.value;
      }
      commit();
      return detail(r, me);
    },

    // ---------- users (FR-USER-001, FR-USER-002) ----------
    users(actor) {
      need(A(actor), 'coordinator');
      return db.users.map((u) => ({ ...pub(u), programName: db.programs.find((p) => p.id === u.programId)?.name || null }));
    },
    createUser(actor, p = {}) {
      need(A(actor), 'coordinator');
      const name = checkText(p.name, 'Name', 2);
      const email = checkText(p.email, 'Email').toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, 'Enter a valid email address.');
      if (db.users.some((u) => u.email.toLowerCase() === email)) fail(409, 'An account with this email already exists.');
      if (!ROLES.includes(p.role)) fail(422, 'Choose a role.');
      if (String(p.password || '').length < 8) fail(422, 'The temporary password needs at least 8 characters.');
      const u = { id: nextId('u'), name, email, role: p.role, status: 'Active', programId: null, password: p.password };
      db.users.push(u);
      if (p.role === 'head' && p.programId) api.setProgramHead(actor, p.programId, u.id);
      commit();
      return pub(u);
    },
    updateUser(actor, id, p = {}) {
      const me = A(actor);
      need(me, 'coordinator');
      const u = user(id) || fail(404, 'User not found.');
      if (p.status && p.status !== u.status) {
        if (u.id === me.id) fail(409, 'You cannot deactivate your own account.');
        if (!['Active', 'Inactive'].includes(p.status)) fail(422, 'Choose Active or Inactive.');
        u.status = p.status;
      }
      if (p.name !== undefined) u.name = checkText(p.name, 'Name', 2);
      if (p.role && p.role !== u.role) {
        if (!ROLES.includes(p.role)) fail(422, 'Choose a role.');
        if (u.id === me.id) fail(409, 'You cannot change your own role.');
        if (u.role === 'head') for (const pr of db.programs) if (pr.headId === u.id) pr.headId = null;
        u.role = p.role;
        u.programId = null;
      }
      if (p.password) {
        if (String(p.password).length < 8) fail(422, 'The password needs at least 8 characters.');
        u.password = p.password;
      }
      if (u.role === 'head' && p.programId !== undefined) api.setProgramHead(actor, p.programId, u.id);
      commit();
      return pub(u);
    },
    setProgramHead(actor, programId, userId) {
      need(A(actor), 'coordinator');
      const pr = db.programs.find((x) => x.id === programId) || fail(404, 'Program not found.');
      if (userId) {
        const u = user(userId) || fail(404, 'User not found.');
        if (u.role !== 'head' || u.status !== 'Active') fail(422, 'Choose an active user with the Program Head role.');
        for (const o of db.programs) if (o.headId === u.id) o.headId = null;
        const old = user(pr.headId);
        if (old) old.programId = null;
        u.programId = pr.id;
        pr.headId = u.id;
      } else {
        const old = user(pr.headId);
        if (old) old.programId = null;
        pr.headId = null;
      }
      commit();
      return { ...pr };
    },

    // ---------- setup (FR-PROG, FR-REQ) ----------
    saveProgram(actor, p = {}) {
      need(A(actor), 'coordinator');
      const name = checkText(p.name, 'Program name', 3);
      if (db.programs.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== p.id)) fail(409, 'A program with this name already exists.');
      let pr = p.id && db.programs.find((x) => x.id === p.id);
      if (pr) pr.name = name;
      else { pr = { id: nextId('prog'), name, headId: null }; db.programs.push(pr); }
      commit();
      return { ...pr };
    },
    saveArea(actor, p = {}) {
      need(A(actor), 'coordinator');
      if (!db.programs.some((x) => x.id === p.programId)) fail(422, 'Choose a program.');
      const no = checkText(p.no, 'Area number');
      const name = checkText(p.name, 'Area name', 3);
      if (db.areas.some((a) => a.programId === p.programId && a.no === no && a.id !== p.id)) fail(409, `Area ${no} already exists in this program.`);
      let a = p.id && db.areas.find((x) => x.id === p.id);
      if (a) { a.no = no; a.name = name; }
      else { a = { id: nextId('area'), programId: p.programId, no, name }; db.areas.push(a); }
      commit();
      return { ...a };
    },
    saveIndicator(actor, p = {}) {
      need(A(actor), 'coordinator');
      const area = db.areas.find((x) => x.id === p.areaId) || fail(422, 'Choose an area.');
      const no = checkText(p.no, 'Indicator number');
      const name = checkText(p.name, 'Indicator name', 3);
      const evName = checkText(p.evidenceName, 'Required evidence item', 3);
      if (!db.formats.some((f) => f.id === p.formatId)) fail(422, 'Choose the required format.');
      if (db.indicators.some((i) => i.programId === area.programId && i.no === no && i.id !== p.id)) fail(409, `Indicator ${no} already exists in this program.`);
      let ind = p.id && db.indicators.find((x) => x.id === p.id);
      if (ind) { ind.areaId = area.id; ind.no = no; ind.name = name; }
      else { ind = { id: nextId('ind'), areaId: area.id, programId: area.programId, no, name }; db.indicators.push(ind); }
      let ev = db.evidenceItems.find((e) => e.indicatorId === ind.id);
      if (ev) { ev.name = evName; ev.formatId = p.formatId; }
      else { ev = { id: nextId('e'), indicatorId: ind.id, name: evName, formatId: p.formatId }; db.evidenceItems.push(ev); }
      commit();
      return { ...ind };
    },
    saveFormat(actor, p = {}) {
      need(A(actor), 'coordinator');
      const name = checkText(p.name, 'Format name', 3);
      const instructions = (Array.isArray(p.instructions) ? p.instructions : String(p.instructions || '').split('\n'))
        .map((s) => String(s).trim()).filter(Boolean);
      if (!instructions.length) fail(422, 'Write at least one instruction.');
      const data = {
        name, outputType: checkText(p.outputType, 'Output type'), layout: checkText(p.layout, 'Layout description'),
        template: checkText(p.template, 'Template file name'), sample: checkText(p.sample, 'Sample file name'), instructions,
      };
      let f = p.id && db.formats.find((x) => x.id === p.id);
      if (f) Object.assign(f, data);
      else { f = { id: nextId('f'), ...data }; db.formats.push(f); }
      commit();
      return structuredClone(f);
    },
    saveSemester(actor, p = {}) {
      need(A(actor), 'coordinator');
      const label = checkText(p.label, 'Semester name', 3);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.start)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.end))) fail(422, 'Choose the start and end dates.');
      if (p.start > p.end) fail(422, 'The end date must be after the start date.');
      const status = p.status === 'Closed' ? 'Closed' : 'Open';
      let s = p.id && db.semesters.find((x) => x.id === p.id);
      if (!s) { s = { id: nextId('s'), current: false }; db.semesters.push(s); }
      Object.assign(s, { label, start: p.start, end: p.end, status });
      if (p.current) { for (const o of db.semesters) o.current = false; s.current = true; }
      commit();
      return { ...s };
    },
    // FR-REQ-004: import existing Google Drive or Sheets files once. They start as Submitted and Not reviewed.
    importFiles(actor, p = {}) {
      const me = A(actor);
      need(me, 'coordinator');
      const sem = semesterOf(p.semesterId || currentSemester().id);
      if (!sem || sem.status === 'Closed') fail(409, 'Choose an open semester for the import.');
      const items = Array.isArray(p.items) ? p.items : [];
      if (!items.length) fail(422, 'Add at least one file to import.');
      for (const it of items) {
        if (!db.indicators.some((i) => i.id === it.indicatorId)) fail(422, 'Every file needs a program, area and indicator.');
        if (!checkText(it.fileName, 'File name')) return null;
      }
      let count = 0;
      for (const it of items) {
        let r = db.requests.find((x) => x.indicatorId === it.indicatorId && x.semesterId === sem.id);
        if (!r) {
          const ev = db.evidenceItems.find((e) => e.indicatorId === it.indicatorId);
          r = { id: nextId('r'), indicatorId: it.indicatorId, semesterId: sem.id, evidenceItemId: ev?.id || null, facultyId: null, dueDate: null, assignedAt: null, instructions: '', review: 'Not reviewed', assessment: 'Not assessed', files: [], remarks: [], history: [] };
          db.requests.push(r);
        }
        const name = String(it.fileName).trim();
        const ext = (name.includes('.') ? name.split('.').pop() : it.source === 'Google Sheets' ? 'xlsx' : 'pdf').toLowerCase();
        const version = Math.max(1, ...r.files.map((f) => f.version));
        r.files.push({
          id: nextId('f'), name: name.includes('.') ? name : `${name}.${ext}`, ext, size: 1, version, docStatus: 'Submitted', uploadedAt: now(),
          uploadedById: me.id, hash: null, thumb: null, duplicate: false, imported: true, source: it.source || 'Google Drive', url: it.url || '',
        });
        log(r, me.id, 'Document', 'Not submitted', 'Submitted', `Imported from ${it.source || 'Google Drive'}${it.earlierMark ? `; earlier mark "${it.earlierMark}" is not used` : ''}`);
        if (r.review === 'Evidence accepted' || r.review === 'Evidence returned') setReview(r, me.id, 'Not reviewed', 'Imported file');
        if (r.review === 'Under review') { log(r, me.id, 'Evidence review', 'Under review', 'Not reviewed', 'Imported file'); r.review = 'Not reviewed'; }
        if (r.assessment !== 'Not assessed') { log(r, me.id, 'Internal assessment', r.assessment, 'Not assessed', 'Imported file'); r.assessment = 'Not assessed'; }
        count++;
      }
      commit();
      return { imported: count };
    },

    // ---------- demo ----------
    resetDemo(actor) {
      need(A(actor), 'coordinator');
      for (const k of Object.keys(db)) delete db[k];
      Object.assign(db, buildSeed());
      startedAt = Date.now();
      base = new Date(DEMO_START).getTime();
      commit();
      return { ok: true };
    },
  };

  return Object.assign(api, { snapshot: () => db });
}
