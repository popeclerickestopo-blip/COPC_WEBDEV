import { describe, it, expect, beforeEach } from 'vitest';
import { createStore, hamming, ApiError } from './store.js';
import { DEMO_PASSWORD } from './seed.js';

const U = {
  coordinator: { id: 'u-flor' },
  head: { id: 'u-estopo' },
  emperio: { id: 'u-emperio' },
  andam: { id: 'u-andam' },
};
let s;
beforeEach(() => { s = createStore(); });

const code = (fn) => { try { fn(); } catch (e) { return e instanceof ApiError ? e.status : 'other'; } return 'ok'; };
const reqOf = (no) => s.requests(U.coordinator).find((r) => r.indicatorNo === no);
const pic = (name, hash) => ({ name, size: 1000, hash, thumb: null });

describe('access (FR-AUTH)', () => {
  it('logs in with a valid email and password', () => {
    expect(s.login('f.flor@msunaawan.edu.ph', DEMO_PASSWORD).role).toBe('coordinator');
  });
  it('denies a wrong password with a message', () => {
    expect(code(() => s.login('f.flor@msunaawan.edu.ph', 'nope'))).toBe(401);
  });
  it('denies an inactive account', () => {
    expect(code(() => s.login('a.mendoza@msunaawan.edu.ph', DEMO_PASSWORD))).toBe(403);
  });
  it('keeps each role to its own functions', () => {
    expect(code(() => s.users(U.emperio))).toBe(403);
    expect(code(() => s.review(U.head, reqOf('4.3').id, { decision: 'accept', complete: true, formatOk: true }))).toBe(403);
    expect(code(() => s.upload(U.head, reqOf('4.2').id, { files: [pic('a.pdf')] }))).toBe(403);
  });
  it('shows a faculty member only the assigned requests', () => {
    const mine = s.requests(U.emperio);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((r) => r.facultyId === 'u-emperio')).toBe(true);
  });
});

describe('sample data matches the Figma screens', () => {
  it('has 52 BSIT indicators split 41 / 4 / 3 / 4', () => {
    const rows = s.rows(U.coordinator, { programId: 'bsit' });
    const count = (b) => rows.filter((r) => r.bucket === b).length;
    expect(rows.length).toBe(52);
    expect([count('Assessed'), count('Under review'), count('Returned'), count('Not submitted')]).toEqual([41, 4, 3, 4]);
  });
  it('flags 4.8 as overdue', () => {
    expect(reqOf('4.8').overdue).toBe(true);
  });
});

describe('uploads (FR-DOC)', () => {
  it('rejects a faculty upload to a request assigned to someone else (FR-RQST-004)', () => {
    expect(code(() => s.upload(U.andam, reqOf('4.2').id, { files: [pic('a.pdf')] }))).toBe(403);
  });
  it('rejects a file type that is not allowed and keeps the allowed ones (FR-DOC-004)', () => {
    const out = s.upload(U.emperio, reqOf('4.8').id, { files: [{ name: 'virus.exe', size: 10 }, { name: 'ok.pdf', size: 10 }] });
    expect(out.rejected).toHaveLength(1);
    expect(out.request.fileCount).toBe(1);
  });
  it('rejects a file over the size limit and an upload where every file is rejected', () => {
    expect(code(() => s.upload(U.emperio, reqOf('4.8').id, { files: [{ name: 'big.pdf', size: 50 * 1024 * 1024 }] }))).toBe(422);
  });
  it('warns about a duplicate picture but does not reject it (FR-DOC-005)', () => {
    const id = reqOf('4.2').id;
    const first = s.upload(U.emperio, id, { files: [pic('lab2-shelf-a.jpg', 'aaaaaaaaaaaaaaaa')] });
    expect(first.request.hasDuplicate).toBe(false);
    const check = s.checkDuplicates(U.emperio, id, [pic('lab2-shelf-b.jpg', 'aaaaaaaaaaaaaaab')]);
    expect(check[0].duplicateOf).toBe('lab2-shelf-a.jpg');
    const second = s.upload(U.emperio, id, { files: [pic('lab2-shelf-b.jpg', 'aaaaaaaaaaaaaaab')] });
    expect(second.request.hasDuplicate).toBe(true);
    expect(second.request.fileCount).toBe(1);
  });
  it('creates a new version, supersedes the old one and sends returned evidence back to Not reviewed (FR-DOC-007, FR-STAT-004)', () => {
    const id = reqOf('4.2').id;
    expect(reqOf('4.2').review).toBe('Evidence returned');
    const { request } = s.upload(U.emperio, id, { files: [pic('new.jpg', 'ffffffffffffffff')] });
    expect(request.review).toBe('Not reviewed');
    const d = s.request(U.emperio, id);
    expect(d.files.find((f) => f.name === 'new.jpg').docStatus).toBe('Resubmitted');
    expect(d.files.find((f) => f.name.startsWith('Equipment-inventory')).docStatus).toBe('Superseded');
  });
  it('resets an accepted assessment when a new version arrives', () => {
    const id = reqOf('4.1').id;
    expect(reqOf('4.1').assessment).toBe('Satisfied');
    s.upload(U.emperio, id, { files: [pic('v2.pdf')] });
    const v = s.request(U.coordinator, id);
    expect(v.review).toBe('Not reviewed');
    expect(v.assessment).toBe('Not assessed');
  });
  it('blocks changes in a closed semester', () => {
    const r = s.requests(U.coordinator, { semesterId: 's-2025-2' });
    expect(r).toHaveLength(0);
    s.saveSemester(U.coordinator, { id: 's-2026-1', label: '1st Semester, AY 2026–2027', start: '2026-08-17', end: '2026-12-19', status: 'Closed' });
    expect(code(() => s.upload(U.emperio, reqOf('4.8').id, { files: [pic('a.pdf')] }))).toBe(409);
  });
});

describe('review and assessment (FR-REV, FR-REM, FR-ASM, FR-STAT)', () => {
  it('sets Under review when the Coordinator opens evidence (FR-REV-002)', () => {
    const id = reqOf('4.7').id;
    expect(reqOf('4.7').review).toBe('Not reviewed');
    expect(s.openForReview(U.coordinator, id).review).toBe('Under review');
  });
  it('requires a remark to return evidence (FR-REM-001)', () => {
    const id = reqOf('4.3').id;
    expect(code(() => s.review(U.coordinator, id, { decision: 'return', remark: '' }))).toBe(422);
    const out = s.review(U.coordinator, id, { decision: 'return', remark: 'Photo of Lab 3 is blurred.' });
    expect(out.review).toBe('Evidence returned');
    expect(out.remarks.at(-1).text).toContain('blurred');
  });
  it('accepts only complete evidence in the required format', () => {
    const id = reqOf('4.3').id;
    expect(code(() => s.review(U.coordinator, id, { decision: 'accept', complete: true, formatOk: false }))).toBe(422);
    expect(s.review(U.coordinator, id, { decision: 'accept', complete: true, formatOk: true }).review).toBe('Evidence accepted');
  });
  it('allows Satisfied only after the evidence is accepted (FR-ASM-002)', () => {
    const id = reqOf('4.3').id;
    expect(code(() => s.assess(U.coordinator, id, { value: 'Satisfied' }))).toBe(422);
    s.review(U.coordinator, id, { decision: 'accept', complete: true, formatOk: true });
    expect(s.assess(U.coordinator, id, { value: 'Satisfied' }).assessment).toBe('Satisfied');
  });
  it('refuses a review change that is not in the state machine (FR-STAT-002)', () => {
    const id = reqOf('4.9').id; // already Evidence accepted
    expect(code(() => s.review(U.coordinator, id, { decision: 'accept', complete: true, formatOk: true }))).toBe(409);
  });
  it('records every status change with user, time and remark (FR-STAT-003)', () => {
    const id = reqOf('4.3').id;
    s.review(U.coordinator, id, { decision: 'return', remark: 'Please resend the calibration sheet.' });
    const h = s.request(U.coordinator, id).history[0];
    expect(h).toMatchObject({ field: 'Evidence review', from: 'Under review', to: 'Evidence returned', userName: 'F. Flor' });
    expect(h.remark).toContain('calibration');
    expect(h.at).toBeTruthy();
  });
  it('lets the Program Head add a correction instruction only to returned evidence (FR-REM-002)', () => {
    expect(s.instruct(U.head, reqOf('4.2').id, 'Visit the custodian first.').remarks.at(-1).kind).toBe('correction');
    expect(code(() => s.instruct(U.head, reqOf('4.1').id, 'x'.repeat(5)))).toBe(422);
  });
});

describe('requests (FR-RQST)', () => {
  it('lets the Program Head assign a request with a responsible person and due date', () => {
    const rows = s.rows(U.head);
    const ind = rows.find((r) => r.indicator.no === '6.7').indicator;
    const out = s.assign(U.head, { indicatorId: ind.id, facultyId: 'u-andam', dueDate: '2026-11-05', instructions: 'Use the 2026 ethics log.' });
    expect(out.facultyName).toBe('K. Andam');
    expect(out.dueDate).toBe('2026-11-05');
    expect(s.requests(U.andam).some((r) => r.indicatorNo === '6.7')).toBe(true);
  });
  it('refuses an inactive faculty member, a missing due date and another program', () => {
    const ind = s.rows(U.head).find((r) => r.indicator.no === '6.7').indicator.id;
    expect(code(() => s.assign(U.head, { indicatorId: ind, facultyId: 'u-mendoza', dueDate: '2026-11-05' }))).toBe(422);
    expect(code(() => s.assign(U.head, { indicatorId: ind, facultyId: 'u-andam' }))).toBe(422);
    expect(code(() => s.assign(U.head, { indicatorId: 'bscs-1.1', facultyId: 'u-andam', dueDate: '2026-11-05' }))).toBe(403);
    expect(code(() => s.assign(U.coordinator, { indicatorId: ind, facultyId: 'u-andam', dueDate: '2026-11-05' }))).toBe(403);
  });
});

describe('setup and import (FR-USER, FR-REQ)', () => {
  it('imports existing files as Submitted and Not reviewed whatever the earlier mark (FR-REQ-004)', () => {
    const id = s.rows(U.coordinator, { programId: 'bsit' }).find((r) => r.indicator.no === '6.7').indicator.id;
    s.importFiles(U.coordinator, { items: [{ indicatorId: id, fileName: 'Ethics-log.xlsx', source: 'Google Sheets', earlierMark: 'Complied' }] });
    const r = s.requests(U.coordinator).find((x) => x.indicatorNo === '6.7');
    expect(r.review).toBe('Not reviewed');
    expect(r.assessment).toBe('Not assessed');
    expect(r.docState).toBe('Submitted');
  });
  it('deactivated users can no longer log in (FR-USER-001)', () => {
    s.updateUser(U.coordinator, 'u-andam', { status: 'Inactive' });
    expect(code(() => s.login('k.andam@msunaawan.edu.ph', DEMO_PASSWORD))).toBe(403);
    expect(code(() => s.me(U.andam))).toBe(401);
  });
  it('prevents the Coordinator from deactivating their own account', () => {
    expect(code(() => s.updateUser(U.coordinator, 'u-flor', { status: 'Inactive' }))).toBe(409);
  });
  it('rejects a duplicate email and a short password', () => {
    expect(code(() => s.createUser(U.coordinator, { name: 'X Y', email: 'j.emperio@msunaawan.edu.ph', role: 'faculty', password: 'longenough' }))).toBe(409);
    expect(code(() => s.createUser(U.coordinator, { name: 'X Y', email: 'x.y@msunaawan.edu.ph', role: 'faculty', password: 'short' }))).toBe(422);
  });
});

describe('picture hash', () => {
  it('counts differing bits', () => {
    expect(hamming('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(hamming('00000000000000ff', '0000000000000000')).toBe(8);
  });
});
