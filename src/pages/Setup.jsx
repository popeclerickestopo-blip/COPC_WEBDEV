import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, MODE } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog, useData } from '../data.jsx';
import { Card, Chip, ErrorBox, Field, Modal, Page, Spinner, Stat, notifyChanged, useAsync, useToast } from '../ui.jsx';
import { ROLE_LABEL } from '../lib/fmt.js';

export default function Setup() {
  const { user } = useAuth();
  const toast = useToast();
  const cat = useCatalog();
  const { reload: reloadCatalog } = useData();
  const [modal, setModal] = useState(null); // { type, item }
  const { data: users, error, reload } = useAsync(() => api.users(), []);
  const refresh = () => { reload(); reloadCatalog(); notifyChanged(); };
  const close = () => setModal(null);
  if (error && !users) return <ErrorBox error={error} onRetry={reload} />;
  if (!users) return <Spinner />;

  const active = users.filter((u) => u.status === 'Active').length;
  const current = cat.semesters.find((s) => s.current);
  const usedBy = (fid) => cat.evidenceItems.filter((e) => e.formatId === fid).length;
  const toggle = async (u) => {
    try { await api.updateUser(u.id, { status: u.status === 'Active' ? 'Inactive' : 'Active' }); toast.success(`${u.name} is now ${u.status === 'Active' ? 'inactive' : 'active'}.`); refresh(); }
    catch (e) { toast.error(e.message); }
  };
  const reset = async () => {
    if (!window.confirm('Reset all sample data to its original state?')) return;
    try { await api.resetDemo(); toast.success('Sample data was reset.'); refresh(); } catch (e) { toast.error(e.message); }
  };

  return (
    <Page title="Setup" subtitle="Manage users, programs, indicators, formats and semesters. Only the COPC Coordinator can change these."
      actions={<button className="btn primary" onClick={() => setModal({ type: 'user' })}>Add user</button>}>
      <div className="stats">
        <Stat label="Users" value={users.length} note={`${active} active`} />
        <Stat label="Programs" value={cat.programs.length} note="In this semester" />
        <Stat label="Indicators" value={cat.indicators.length} note="Across all programs" />
        <Stat label="Semester" value={current?.status || '—'} tone="green" note={current?.label} />
      </div>
      <div className="cols">
        <div className="col-main">
          <Card title="Users and roles" actions={<span className="muted small">Roles: Faculty Member, Program Head, COPC Coordinator</span>}>
            <div className="table-wrap">
              <table className="table stack-sm">
                <thead><tr><th>Name</th><th>Role</th><th>Program</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td data-label="Name"><strong>{u.name}</strong><small>{u.email}</small></td>
                      <td data-label="Role">{ROLE_LABEL[u.role]}</td>
                      <td data-label="Program">{u.role === 'head' ? (u.programName || <span className="muted">Not assigned</span>) : '—'}</td>
                      <td data-label="Status"><Chip>{u.status}</Chip></td>
                      <td className="actions">
                        <button className="btn small" onClick={() => setModal({ type: 'user', item: u })}>Edit</button>
                        {u.id !== user.id && <button className="btn small" onClick={() => toggle(u)}>{u.status === 'Active' ? 'Deactivate' : 'Activate'}</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Required formats" actions={<button className="btn small" onClick={() => setModal({ type: 'format' })}>Add required format</button>}>
            <div className="table-wrap">
              <table className="table stack-sm">
                <thead><tr><th>Required format</th><th>Output</th><th>Template</th><th>Used by</th><th><span className="sr-only">Edit</span></th></tr></thead>
                <tbody>
                  {cat.formats.map((f) => (
                    <tr key={f.id}><td data-label="Format"><strong>{f.name}</strong><small>{f.layout}</small></td><td data-label="Output">{f.outputType}</td><td data-label="Template">{f.template}</td>
                      <td data-label="Used by">{usedBy(f.id)} items</td><td className="actions"><button className="btn small" onClick={() => setModal({ type: 'format', item: f })}>Edit</button></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
        <div className="col-side">
          <Card title="Programs, areas and indicators">
            <p className="muted small">{cat.programs.length} programs · 6 areas each · {cat.indicators.length} indicators. Each indicator has evidence items and a required format.</p>
            <ul className="plain heads">
              {cat.programs.map((p) => (
                <li key={p.id}><span>{p.name}</span>
                  <select aria-label={`Program Head of ${p.name}`} value={p.headId || ''} onChange={async (e) => {
                    try { await api.setProgramHead(p.id, e.target.value || null); toast.success('Program Head updated.'); refresh(); } catch (er) { toast.error(er.message); }
                  }}>
                    <option value="">No Program Head</option>
                    {users.filter((u) => u.role === 'head' && u.status === 'Active').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select></li>
              ))}
            </ul>
            <Link to="/setup/indicators" className="btn block">Manage indicators</Link>
          </Card>
          <Card title="Semesters">
            <ul className="plain sems">{cat.semesters.map((s) => <li key={s.id}><span><strong>{s.status}</strong> {s.label}{s.current ? ' (current)' : ''}</span><Chip>{s.status}</Chip></li>)}</ul>
            <p className="muted small">Closing a semester makes its records read-only.</p>
            <button className="btn block" onClick={() => setModal({ type: 'semesters' })}>Manage semesters</button>
          </Card>
          <Card title="Import existing files">
            <p className="muted small">Link files from Google Drive or Sheets to the matching program, area and indicator. Imported files start as Submitted and Not reviewed, whatever their earlier complied mark.</p>
            <button className="btn block" onClick={() => setModal({ type: 'import' })}>Import files</button>
          </Card>
          <p className="muted small center">{MODE === 'demo' ? 'Demo mode. ' : ''}<button className="link-btn" onClick={reset}>Reset sample data</button></p>
        </div>
      </div>
      {modal?.type === 'user' && <UserModal item={modal.item} programs={cat.programs} onClose={close} onSaved={refresh} />}
      {modal?.type === 'format' && <FormatModal item={modal.item} onClose={close} onSaved={refresh} />}
      {modal?.type === 'semesters' && <SemestersModal semesters={cat.semesters} onClose={close} onSaved={refresh} />}
      {modal?.type === 'import' && <ImportModal onClose={close} onSaved={refresh} />}
    </Page>
  );
}

function useForm(initial) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  return { v, errors, setErrors, set: (k) => (e) => { setV((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e })); setErrors((x) => ({ ...x, [k]: '', form: '' })); } };
}

function UserModal({ item, programs, onClose, onSaved }) {
  const toast = useToast();
  const f = useForm({ name: item?.name || '', email: item?.email || '', role: item?.role || 'faculty', programId: item?.programId || '', password: '' });
  const [busy, setBusy] = useState(false);
  async function save() {
    const e = {};
    if (f.v.name.trim().length < 2) e.name = 'Enter the full name.';
    if (!item && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.v.email)) e.email = 'Enter a valid email address.';
    if ((!item || f.v.password) && f.v.password.length < 8) e.password = 'Use at least 8 characters.';
    if (Object.keys(e).length) { f.setErrors(e); return; }
    setBusy(true);
    try {
      if (item) await api.updateUser(item.id, { name: f.v.name, role: f.v.role, programId: f.v.role === 'head' ? f.v.programId || null : undefined, ...(f.v.password ? { password: f.v.password } : {}) });
      else await api.createUser({ ...f.v, programId: f.v.role === 'head' ? f.v.programId : undefined });
      toast.success(item ? 'User updated.' : 'User created. Give them the temporary password.');
      onSaved(); onClose();
    } catch (er) { f.setErrors({ form: er.message }); } finally { setBusy(false); }
  }
  return (
    <Modal title={item ? 'Edit user' : 'Add user'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>Save</button></>}>
      {f.errors.form && <div className="notice error" role="alert">{f.errors.form}</div>}
      <Field label="Name" error={f.errors.name}><input value={f.v.name} onChange={f.set('name')} /></Field>
      <Field label="University email" error={f.errors.email}><input type="email" value={f.v.email} disabled={!!item} onChange={f.set('email')} /></Field>
      <Field label="Role"><select value={f.v.role} onChange={f.set('role')}>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      {f.v.role === 'head' && <Field label="Program"><select value={f.v.programId} onChange={f.set('programId')}><option value="">Not assigned</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
      <Field label={item ? 'New password (optional)' : 'Temporary password'} error={f.errors.password}><input type="password" autoComplete="new-password" value={f.v.password} onChange={f.set('password')} /></Field>
    </Modal>
  );
}

function FormatModal({ item, onClose, onSaved }) {
  const toast = useToast();
  const f = useForm({ name: item?.name || '', outputType: item?.outputType || 'PDF', layout: item?.layout || '', template: item?.template || '', sample: item?.sample || '', instructions: (item?.instructions || []).join('\n') });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { await api.saveFormat({ ...(item ? { id: item.id } : {}), ...f.v }); toast.success('Required format saved.'); onSaved(); onClose(); }
    catch (er) { f.setErrors({ form: er.message }); } finally { setBusy(false); }
  }
  return (
    <Modal title={item ? 'Edit required format' : 'Add required format'} onClose={onClose} wide footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>Save</button></>}>
      {f.errors.form && <div className="notice error" role="alert">{f.errors.form}</div>}
      <Field label="Format name"><input value={f.v.name} onChange={f.set('name')} /></Field>
      <div className="form-grid">
        <Field label="Output type"><select value={f.v.outputType} onChange={f.set('outputType')}><option>PDF</option><option>XLSX</option><option>DOCX</option></select></Field>
        <Field label="Layout description"><input value={f.v.layout} onChange={f.set('layout')} /></Field>
        <Field label="Template file"><input value={f.v.template} onChange={f.set('template')} placeholder="template.docx" /></Field>
        <Field label="Sample file"><input value={f.v.sample} onChange={f.set('sample')} placeholder="sample.pdf" /></Field>
      </div>
      <Field label="Instructions (one per line)"><textarea rows={5} value={f.v.instructions} onChange={f.set('instructions')} /></Field>
    </Modal>
  );
}

function SemestersModal({ semesters, onClose, onSaved }) {
  const toast = useToast();
  const [edit, setEdit] = useState(null);
  const f = useForm({ label: '', start: '', end: '', status: 'Open', current: false });
  const begin = (s) => { setEdit(s || {}); f.set('label')(s?.label || ''); f.set('start')(s?.start || ''); f.set('end')(s?.end || ''); f.set('status')(s?.status || 'Open'); f.set('current')(!!s?.current); };
  async function save() {
    try { await api.saveSemester({ ...(edit.id ? { id: edit.id } : {}), ...f.v }); toast.success('Semester saved.'); onSaved(); setEdit(null); }
    catch (er) { f.setErrors({ form: er.message }); }
  }
  return (
    <Modal title="Semesters" onClose={onClose} footer={<button className="btn" onClick={onClose}>Done</button>}>
      {!edit ? (
        <>
          <ul className="plain sems">{semesters.map((s) => <li key={s.id}><span>{s.label}{s.current ? ' (current)' : ''}<small className="muted"> {s.start} to {s.end}</small></span><span><Chip>{s.status}</Chip> <button className="btn small" onClick={() => begin(s)}>Edit</button></span></li>)}</ul>
          <button className="btn" onClick={() => begin(null)}>Add semester</button>
        </>
      ) : (
        <>
          {f.errors.form && <div className="notice error" role="alert">{f.errors.form}</div>}
          <Field label="Name"><input value={f.v.label} onChange={f.set('label')} placeholder="2nd Semester, AY 2026–2027" /></Field>
          <div className="form-grid"><Field label="Start date"><input type="date" value={f.v.start} onChange={f.set('start')} /></Field><Field label="End date"><input type="date" value={f.v.end} onChange={f.set('end')} /></Field></div>
          <Field label="Status"><select value={f.v.status} onChange={f.set('status')}><option>Open</option><option>Closed</option></select></Field>
          <label className="check"><input type="checkbox" checked={f.v.current} onChange={f.set('current')} /><span>Mark as the current semester</span></label>
          <div className="btn-row"><button className="btn primary" onClick={save}>Save semester</button><button className="btn" onClick={() => setEdit(null)}>Back</button></div>
        </>
      )}
    </Modal>
  );
}

function ImportModal({ onClose, onSaved }) {
  const toast = useToast();
  const { programs, areasOf, indicatorsOf, semester } = useCatalog();
  const f = useForm({ programId: programs[0].id, areaId: areasOf(programs[0].id)[0]?.id || '', indicatorId: '', source: 'Google Drive', fileName: '', url: '', earlierMark: 'Complied' });
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const areas = areasOf(f.v.programId);
  const inds = indicatorsOf(f.v.areaId);
  const add = () => {
    const e = {};
    if (!f.v.indicatorId) e.indicatorId = 'Choose an indicator.';
    if (!f.v.fileName.trim()) e.fileName = 'Enter the file name.';
    if (Object.keys(e).length) { f.setErrors(e); return; }
    const ind = inds.find((i) => i.id === f.v.indicatorId);
    setItems((l) => [...l, { indicatorId: ind.id, label: `${ind.no} ${ind.name}`, fileName: f.v.fileName.trim(), url: f.v.url, source: f.v.source, earlierMark: f.v.earlierMark }]);
    f.set('fileName')('');
  };
  async function run() {
    setBusy(true);
    try { const out = await api.importFiles({ semesterId: semester.id, items }); toast.success(`${out.imported} file${out.imported > 1 ? 's' : ''} imported as Submitted and Not reviewed.`); onSaved(); onClose(); }
    catch (er) { f.setErrors({ form: er.message }); } finally { setBusy(false); }
  }
  return (
    <Modal title="Import existing files" onClose={onClose} wide footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!items.length || busy} onClick={run}>Import {items.length || ''} file{items.length === 1 ? '' : 's'}</button></>}>
      {f.errors.form && <div className="notice error" role="alert">{f.errors.form}</div>}
      <div className="form-grid">
        <Field label="Program"><select value={f.v.programId} onChange={(e) => { f.set('programId')(e); f.set('areaId')(areasOf(e.target.value)[0]?.id || ''); f.set('indicatorId')(''); }}>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Area"><select value={f.v.areaId} onChange={(e) => { f.set('areaId')(e); f.set('indicatorId')(''); }}>{areas.map((a) => <option key={a.id} value={a.id}>Area {a.no}: {a.name}</option>)}</select></Field>
        <Field label="Indicator" error={f.errors.indicatorId}><select value={f.v.indicatorId} onChange={f.set('indicatorId')}><option value="">Choose an indicator</option>{inds.map((i) => <option key={i.id} value={i.id}>{i.no} {i.name}</option>)}</select></Field>
        <Field label="Source"><select value={f.v.source} onChange={f.set('source')}><option>Google Drive</option><option>Google Sheets</option></select></Field>
        <Field label="File name" error={f.errors.fileName}><input value={f.v.fileName} onChange={f.set('fileName')} placeholder="Equipment-inventory-2025.xlsx" /></Field>
        <Field label="Link (optional)"><input value={f.v.url} onChange={f.set('url')} placeholder="https://drive.google.com/…" /></Field>
        <Field label="Earlier mark in the old sheet" hint="Kept for reference only. The file starts as Not reviewed."><select value={f.v.earlierMark} onChange={f.set('earlierMark')}><option>Complied</option><option>Not complied</option><option>No mark</option></select></Field>
      </div>
      <button className="btn" onClick={add}>Add to import list</button>
      {items.length > 0 && <ul className="plain pending">{items.map((i, n) => <li key={n}><span><strong>{i.fileName}</strong> <span className="muted small">{i.source}</span></span><span className="muted small">{i.label}</span><button className="btn small" onClick={() => setItems((l) => l.filter((_, x) => x !== n))}>Remove</button></li>)}</ul>}
    </Modal>
  );
}
