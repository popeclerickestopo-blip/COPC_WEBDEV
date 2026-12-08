// Sample data for the COPC Monitoring System. It follows the SRS (three roles, three
// separate statuses, Satisfied / Partially satisfied / Not satisfied) and the Figma screens.
// Only BS Information Technology has requests in the current semester; the other programs
// exist so the Coordinator can see all programs.

export const DEMO_START = '2026-10-21T09:00:00+08:00'; // "today" inside the demo
export const DEMO_PASSWORD = 'password123'; // sample data only, never a real password
const DOMAIN = 'msunaawan.edu.ph';
const COORD = 'u-flor';
const HEAD = 'u-estopo';
const SEM = 's-2026-1';
const FAC = ['u-emperio', 'u-andam'];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const AREA_NAMES = [
  'Faculty',
  'Curriculum and Instruction',
  'Library and Learning Resources',
  'Laboratories and Facilities',
  'Student Services',
  'Research and Extension',
];
const INDICATOR_NAMES = [
  ['Faculty roster and qualifications', 'Faculty credentials and licenses', 'Faculty-to-student ratio', 'Faculty development plan', 'Faculty research and extension load', 'Faculty load certification', 'Faculty performance evaluation', 'Faculty recruitment and promotion policy', 'Faculty service records'],
  ['Program curriculum', 'Course descriptions', 'Learning outcomes map', 'Syllabi per course', 'Assessment tools', 'Internship program documents', 'Thesis and capstone guidelines', 'Instructional materials', 'Graduation requirements'],
  ['Library holdings list', 'Journal and e-resource subscriptions', 'Library seating and facilities', 'Library staff list', 'Library hours policy', 'Learning resource inventory', 'Online learning platform', 'Acquisition plan', 'Library usage report'],
  ['Laboratory room list and floor plan', 'Equipment inventory', 'Equipment calibration and maintenance logs', 'Safety protocols and signage', 'Computer-to-student ratio', 'Internet and network facilities', 'Laboratory manuals', 'Consumables and supplies record', 'Technician assignments'],
  ['Admission and retention policy', 'Guidance and counseling services', 'Scholarship and financial assistance', 'Student handbook', 'Student organizations', 'Career and placement services', 'Health services', 'Student feedback records'],
  ['Research agenda', 'Research fund and incentives', 'Published research output', 'Extension program plan', 'Extension activity reports', 'Community partners (MOAs)', 'Research ethics review', 'Linkages and partnerships'],
];

const PROGRAMS = [
  { id: 'bsit', name: 'BS Information Technology', headId: HEAD },
  { id: 'bscs', name: 'BS Computer Science', headId: null },
  { id: 'bsis', name: 'BS Information Systems', headId: null },
  { id: 'bsba-mm', name: 'BSBA Marketing Management', headId: null },
  { id: 'bsba-fm', name: 'BSBA Financial Management', headId: null },
  { id: 'bsa', name: 'BS Accountancy', headId: null },
];

const FORMATS = [
  {
    id: 'f-signed', name: 'Signed document with scanned pages', outputType: 'PDF',
    layout: 'One document per requirement, signed pages scanned and attached',
    template: 'signed-doc.docx', sample: 'signed-doc-sample.pdf',
    instructions: ['One document per requirement', 'Signed pages scanned and attached', 'Program name and semester on the first page', 'File named [indicator no.] [document title]'],
  },
  {
    id: 'f-photo', name: 'Photo documentation (2 per page)', outputType: 'PDF',
    layout: 'Two photos per page, each with a caption',
    template: 'photo-doc.docx', sample: 'photo-doc-sample.pdf',
    instructions: ['Two photos per page', 'A short caption under each photo', 'Program name and semester on the first page', 'File named [indicator no.] [document title]'],
  },
  {
    id: 'f-table', name: 'Table or list (Excel)', outputType: 'XLSX',
    layout: 'One sheet per requirement with a header row',
    template: 'list-template.xlsx', sample: 'list-sample.xlsx',
    instructions: ['One sheet per requirement', 'Header row with program name and semester', 'One record per row', 'File named [indicator no.] [document title]'],
  },
];
const FORMAT_OVERRIDE = { '4.2': 'f-signed', '4.3': 'f-photo' };
const formatFor = (name) => {
  if (/inventory|roster|ratio|holdings|usage|records|logs/i.test(name)) return 'f-table';
  if (/facilit|signage|seating|room/i.test(name)) return 'f-photo';
  return 'f-signed';
};
const evidenceName = (name, formatId) =>
  `${name} (${formatId === 'f-table' ? 'list' : formatId === 'f-photo' ? 'photos' : 'signed copy'})`;

const at = (date, hour = 10, minute = 0) =>
  new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`).toISOString();
const shift = (date, days) => {
  const d = new Date(`${date}T12:00:00+08:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const slug = (s) => s.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');

function fakeHash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

function thumb(label, hue) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='160'><rect width='240' height='160' fill='hsl(${hue},35%,88%)'/><rect x='24' y='26' width='192' height='108' rx='8' fill='hsl(${hue},35%,74%)'/><text x='120' y='85' font-family='sans-serif' font-size='13' text-anchor='middle' fill='hsl(${hue},45%,22%)'>${label}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

export function buildSeed() {
  let seq = 0;
  const nid = (p) => `${p}-${++seq}`;

  const users = [
    { id: COORD, name: 'F. Flor', email: `f.flor@${DOMAIN}`, role: 'coordinator', status: 'Active', programId: null },
    { id: HEAD, name: 'C. Estopo', email: `c.estopo@${DOMAIN}`, role: 'head', status: 'Active', programId: 'bsit' },
    { id: 'u-emperio', name: 'J. Emperio', email: `j.emperio@${DOMAIN}`, role: 'faculty', status: 'Active', programId: null },
    { id: 'u-andam', name: 'K. Andam', email: `k.andam@${DOMAIN}`, role: 'faculty', status: 'Active', programId: null },
    { id: 'u-mendoza', name: 'A. Mendoza', email: `a.mendoza@${DOMAIN}`, role: 'faculty', status: 'Inactive', programId: null },
  ].map((u) => ({ ...u, password: DEMO_PASSWORD }));
  const nameOf = (id) => users.find((u) => u.id === id)?.name || 'Unknown';

  const semesters = [
    { id: SEM, label: '1st Semester, AY 2026–2027', start: '2026-08-17', end: '2026-12-19', status: 'Open', current: true },
    { id: 's-2025-2', label: '2nd Semester, AY 2025–2026', start: '2026-01-12', end: '2026-05-30', status: 'Closed', current: false },
  ];

  const areas = [];
  const indicators = [];
  const evidenceItems = [];
  for (const p of PROGRAMS) {
    AREA_NAMES.forEach((areaName, ai) => {
      const areaId = `${p.id}-A${ai + 1}`;
      areas.push({ id: areaId, programId: p.id, no: ROMAN[ai], name: areaName });
      INDICATOR_NAMES[ai].forEach((name, k) => {
        const no = `${ai + 1}.${k + 1}`;
        const id = `${p.id}-${no}`;
        const formatId = FORMAT_OVERRIDE[no] || formatFor(name);
        indicators.push({ id, areaId, programId: p.id, no, name });
        evidenceItems.push({ id: `e-${id}`, indicatorId: id, name: evidenceName(name, formatId), formatId });
      });
    });
  }

  const H = (userId, field, from, to, when, remark = '') => ({ id: nid('h'), at: when, userId, field, from, to, remark });
  const file = (name, kb, when, docStatus, version, by, extra = {}) => ({
    id: nid('f'), name, ext: name.split('.').pop().toLowerCase(), size: Math.round(kb * 1024),
    version, docStatus, uploadedAt: when, uploadedById: by, hash: null, thumb: null, duplicate: false, ...extra,
  });
  const remark = (kind, byId, text, when) => ({ id: nid('m'), kind, byId, role: kind === 'correction' ? 'head' : 'coordinator', text, at: when });
  const assignedEvent = (fid, due, when) => H(HEAD, 'Assignment', '', `Assigned to ${nameOf(fid)}, due ${due}`, when);

  const requests = [];
  const add = (ind, o) => {
    requests.push({
      id: nid('r'), indicatorId: ind.id, semesterId: SEM, evidenceItemId: `e-${ind.id}`,
      facultyId: o.faculty ?? null, dueDate: o.due ?? null, assignedAt: o.assigned ?? null,
      instructions: o.instructions || '', review: o.review || 'Not reviewed', assessment: o.assessment || 'Not assessed',
      files: o.files || [], remarks: o.remarks || [], history: o.history || [],
    });
  };

  // Special cases (statuses from the Figma screens). Everything else is Assessed as Satisfied.
  const SPECIAL = {
    '1.3': { assessment: 'Partially satisfied' },
    '3.2': { assessment: 'Partially satisfied' },
    '5.2': { assessment: 'Not satisfied' },
    '4.1': { faculty: 'u-emperio', due: '2026-09-30', nfiles: 3 },
    '4.4': { faculty: 'u-emperio', due: '2026-09-30', nfiles: 6 },
    '4.5': { faculty: 'u-andam', due: '2026-09-30', nfiles: 2 },
    '4.6': { faculty: 'u-andam', due: '2026-10-04', nfiles: 3, assessment: 'Partially satisfied' },
  };

  for (const ind of indicators.filter((i) => i.programId === 'bsit')) {
    const [ai, k] = ind.no.split('.').map((n) => Number(n) - 1);
    const no = ind.no;
    const base = `${no} ${slug(ind.name)}`;

    if (no === '4.2') {
      const fid = 'u-emperio', due = '2026-10-15', up = at('2026-10-12', 15);
      add(ind, {
        faculty: fid, due, assigned: at('2026-10-01', 9), review: 'Evidence returned',
        instructions: 'Use the latest inventory of Laboratories 1 to 3.',
        files: [file('Equipment-inventory-1st-sem-2026.xlsx', 184, up, 'Submitted', 1, fid)],
        remarks: [
          remark('review', COORD, 'Quantities in Lab 2 do not match the floor plan. Please update the inventory and upload a new version.', at('2026-10-18', 10, 30)),
          remark('correction', HEAD, 'Please coordinate with the laboratory custodian before uploading again.', at('2026-10-19', 9, 15)),
        ],
        history: [
          assignedEvent(fid, due, at('2026-10-01', 9)),
          H(fid, 'Document', 'Not submitted', 'Submitted', up, '1 file, version 1'),
          H(COORD, 'Evidence review', 'Not reviewed', 'Under review', at('2026-10-18', 10)),
          H(COORD, 'Evidence review', 'Under review', 'Evidence returned', at('2026-10-18', 10, 30), 'Quantities in Lab 2 do not match the floor plan.'),
        ],
      });
    } else if (no === '4.3') {
      const fid = 'u-emperio', due = '2026-10-24', up = at('2026-10-19', 14);
      const h = fakeHash('aircon-lab3');
      add(ind, {
        faculty: fid, due, assigned: at('2026-10-06', 9), review: 'Under review',
        files: [
          file('Calibration-logs-2026.xlsx', 41, up, 'Submitted', 1, fid),
          file('aircon-lab3.jpg', 1434, up, 'Submitted', 1, fid, { hash: h, thumb: thumb('aircon-lab3.jpg', 200) }),
          file('aircon-lab3-copy.jpg', 1434, up, 'Submitted', 1, fid, { hash: h, thumb: thumb('aircon-lab3-copy.jpg', 200), duplicate: true, duplicateOf: 'aircon-lab3.jpg' }),
        ],
        history: [
          assignedEvent(fid, due, at('2026-10-06', 9)),
          H(fid, 'Document', 'Not submitted', 'Submitted', up, '3 files, version 1, 1 possible duplicate'),
          H(COORD, 'Evidence review', 'Not reviewed', 'Under review', at('2026-10-20', 9)),
        ],
      });
    } else if (no === '4.7') {
      const fid = 'u-emperio', due = '2026-10-24';
      add(ind, {
        faculty: fid, due, assigned: at('2026-10-06', 9), review: 'Not reviewed',
        files: [
          file('lab-manual-v1.pdf', 1800, at('2026-10-14', 10), 'Superseded', 1, fid),
          file('lab-manual-v2.pdf', 2100, at('2026-10-20', 11), 'Resubmitted', 2, fid),
          file('lab-manual-annex.pdf', 640, at('2026-10-20', 11), 'Resubmitted', 2, fid),
        ],
        remarks: [remark('review', COORD, 'The annex with the experiment sheets is missing.', at('2026-10-17', 14))],
        history: [
          assignedEvent(fid, due, at('2026-10-06', 9)),
          H(fid, 'Document', 'Not submitted', 'Submitted', at('2026-10-14', 10), '1 file, version 1'),
          H(COORD, 'Evidence review', 'Not reviewed', 'Under review', at('2026-10-17', 13)),
          H(COORD, 'Evidence review', 'Under review', 'Evidence returned', at('2026-10-17', 14), 'The annex with the experiment sheets is missing.'),
          H(fid, 'Document', 'Submitted', 'Resubmitted', at('2026-10-20', 11), '2 files, version 2'),
          H(fid, 'Evidence review', 'Evidence returned', 'Not reviewed', at('2026-10-20', 11)),
        ],
      });
    } else if (no === '4.8') {
      const fid = 'u-emperio', due = '2026-10-20';
      add(ind, { faculty: fid, due, assigned: at('2026-10-06', 9), history: [assignedEvent(fid, due, at('2026-10-06', 9))] });
    } else if (no === '4.9') {
      const fid = 'u-emperio', due = '2026-10-17', up = at('2026-10-16', 15);
      add(ind, {
        faculty: fid, due, assigned: at('2026-10-02', 9), review: 'Evidence accepted',
        files: [file('Technician-assignments-2026.pdf', 310, up, 'Submitted', 1, fid)],
        history: [
          assignedEvent(fid, due, at('2026-10-02', 9)),
          H(fid, 'Document', 'Not submitted', 'Submitted', up, '1 file, version 1'),
          H(COORD, 'Evidence review', 'Not reviewed', 'Under review', at('2026-10-20', 9)),
          H(COORD, 'Evidence review', 'Under review', 'Evidence accepted', at('2026-10-20', 9, 40)),
        ],
      });
    } else if (no === '2.4') {
      const fid = 'u-andam', due = '2026-10-14', up = at('2026-10-10', 10, 20);
      add(ind, {
        faculty: fid, due, assigned: at('2026-09-28', 9),
        files: [file('Syllabi-per-course-2026.pdf', 950, up, 'Submitted', 1, fid)],
        history: [assignedEvent(fid, due, at('2026-09-28', 9)), H(fid, 'Document', 'Not submitted', 'Submitted', up, '1 file, version 1')],
      });
    } else if (no === '2.6' || no === '6.3') {
      const fid = no === '2.6' ? 'u-emperio' : 'u-andam';
      const due = no === '2.6' ? '2026-10-12' : '2026-10-10';
      const up = at(shift(due, -2), 11);
      const text = no === '2.6' ? 'The signature page of the signed document is missing.' : 'Only 3 of 5 publications have proof of publication.';
      const when = at(shift(due, 3), 10);
      add(ind, {
        faculty: fid, due, assigned: at(shift(due, -14), 9), review: 'Evidence returned',
        files: [file(`${base}.pdf`, 420, up, 'Submitted', 1, fid)],
        remarks: [remark('review', COORD, text, when)],
        history: [
          assignedEvent(fid, due, at(shift(due, -14), 9)),
          H(fid, 'Document', 'Not submitted', 'Submitted', up, '1 file, version 1'),
          H(COORD, 'Evidence review', 'Not reviewed', 'Under review', at(shift(due, 3), 9)),
          H(COORD, 'Evidence review', 'Under review', 'Evidence returned', when, text),
        ],
      });
    } else if (no === '3.5') {
      const fid = 'u-mendoza', due = '2026-10-25';
      add(ind, { faculty: fid, due, assigned: at('2026-10-21', 8), history: [assignedEvent(fid, due, at('2026-10-21', 8))] });
    } else if (no === '5.6') {
      const fid = 'u-mendoza', due = '2026-10-16';
      add(ind, { faculty: fid, due, assigned: at('2026-10-06', 9), history: [assignedEvent(fid, due, at('2026-10-06', 9))] });
    } else if (no === '6.7') {
      // Not assigned yet: shows the "no one is responsible" case (problem P-01 in the SRS).
    } else {
      const o = SPECIAL[no] || {};
      const fid = o.faculty || FAC[(ai + k) % 2];
      const due = o.due || shift('2026-09-30', -((ai * 3 + k) % 10));
      const up = shift(due, -3);
      const assessment = o.assessment || 'Satisfied';
      const n = o.nfiles || 1;
      const files = Array.from({ length: n }, (_, i) =>
        file(n === 1 ? `${base}.pdf` : `${base}-part-${i + 1}.pdf`, 220 + ((ai * 7 + k * 13 + i * 31) % 400), at(up, 14), 'Submitted', 1, fid));
      add(ind, {
        faculty: fid, due, assigned: at(shift(due, -14), 9), review: 'Evidence accepted', assessment, files,
        history: [
          assignedEvent(fid, due, at(shift(due, -14), 9)),
          H(fid, 'Document', 'Not submitted', 'Submitted', at(up, 14), `${n} file${n > 1 ? 's' : ''}, version 1`),
          H(COORD, 'Evidence review', 'Not reviewed', 'Under review', at(shift(up, 1), 9)),
          H(COORD, 'Evidence review', 'Under review', 'Evidence accepted', at(shift(up, 1), 11)),
          H(COORD, 'Internal assessment', 'Not assessed', assessment, at(shift(up, 2), 10)),
        ],
      });
    }
  }

  return {
    users, programs: PROGRAMS.map((p) => ({ ...p })), areas, indicators, evidenceItems,
    formats: FORMATS.map((f) => ({ ...f, instructions: [...f.instructions] })), semesters, requests,
    meta: { last: null, seq: 1000 },
  };
}
