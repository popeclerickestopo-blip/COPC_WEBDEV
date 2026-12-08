import { useState } from 'react';
import { api } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog } from '../data.jsx';
import { Card, Chip, ErrorBox, Field, Notice, Page, Spinner, notifyChanged, useAsync, useToast } from '../ui.jsx';
import { DueCell } from '../components/common.jsx';
import { fmtDate } from '../lib/fmt.js';

export default function AssignRequest() {
  const { user } = useAuth();
  const toast = useToast();
  const { programs, semesters, areasOf, indicatorsOf, evidenceItems, semester: current, programName } = useCatalog();
  const pid = user.programId;
  const openSemesters = semesters.filter((s) => s.status === 'Open');
  const areas = pid ? areasOf(pid) : [];
  const blank = { semesterId: openSemesters.find((s) => s.id === current.id)?.id || openSemesters[0]?.id || '', areaId: areas[0]?.id || '', indicatorId: '', facultyId: '', dueDate: '', instructions: '' };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const { data, error, reload } = useAsync(async () => {
    if (!pid) return null;
    const [faculty, requests] = await Promise.all([api.faculty(), api.requests({ semesterId: form.semesterId || current.id })]);
    return { faculty, requests };
  }, [pid, form.semesterId]);

  if (!pid) return <Page title="Assign a request"><Notice tone="warn">No program is assigned to you yet. Ask the COPC Coordinator.</Notice></Page>;
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value, ...(k === 'areaId' ? { indicatorId: '' } : {}) })); setErrors((x) => ({ ...x, [k]: '' })); };
  const indicators = indicatorsOf(form.areaId);
  const evidence = evidenceItems.find((e) => e.indicatorId === form.indicatorId);
  const existing = data.requests.find((r) => r.indicatorId === form.indicatorId);
  const recent = [...data.requests].filter((r) => r.assignedAt).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt)).slice(0, 4);
  const late = data.requests.filter((r) => r.overdue);
  const pending = data.requests.filter((r) => r.bucket !== 'Assessed' && !r.overdue);

  function validate() {
    const e = {};
    if (!form.semesterId) e.semesterId = 'Choose a semester.';
    if (!form.indicatorId) e.indicatorId = 'Choose an indicator.';
    if (!form.facultyId) e.facultyId = 'Choose the responsible faculty member.';
    if (!form.dueDate) e.dueDate = 'Choose a due date.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }
  async function submit(ev) {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const out = await api.assign(form);
      toast.success(`${out.indicatorNo} was assigned to ${out.facultyName}, due ${fmtDate(out.dueDate)}.`);
      setForm({ ...blank, semesterId: form.semesterId, areaId: form.areaId });
      reload();
      notifyChanged();
    } catch (e) { toast.error(e.message); setErrors({ form: e.message }); } finally { setBusy(false); }
  }

  return (
    <Page title="Assign a request" subtitle="Ask a faculty member for the evidence of one indicator, with a due date.">
      <div className="cols">
        <div className="col-main">
          <Card title="Request details">
            <form className="form-grid" onSubmit={submit} noValidate>
              <Field label="Program"><select disabled value={pid}>{programs.filter((p) => p.id === pid).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              <Field label="Semester" error={errors.semesterId}>
                <select value={form.semesterId} onChange={set('semesterId')}>{openSemesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              </Field>
              <Field label="Area">
                <select value={form.areaId} onChange={set('areaId')}>{areas.map((a) => <option key={a.id} value={a.id}>Area {a.no}: {a.name}</option>)}</select>
              </Field>
              <Field label="Indicator" error={errors.indicatorId}>
                <select value={form.indicatorId} onChange={set('indicatorId')}>
                  <option value="">Choose an indicator</option>
                  {indicators.map((i) => <option key={i.id} value={i.id}>{i.no} {i.name}</option>)}
                </select>
              </Field>
              <Field label="Required evidence item" hint="Set by the Coordinator with its required format.">
                <select disabled value={evidence?.id || ''}><option value="">{evidence ? evidence.name : 'Shown after you choose an indicator'}</option></select>
              </Field>
              <Field label="Responsible faculty member" error={errors.facultyId}>
                <select value={form.facultyId} onChange={set('facultyId')}>
                  <option value="">Choose a faculty member</option>
                  {data.faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </Field>
              <Field label="Due date" error={errors.dueDate}><input type="date" value={form.dueDate} onChange={set('dueDate')} /></Field>
              {existing && <div className="full"><Notice tone="warn">{existing.indicatorNo} is already assigned to {existing.facultyName || 'no one'}{existing.dueDate ? `, due ${fmtDate(existing.dueDate)}` : ''}. Assigning it again replaces the responsible person and due date.</Notice></div>}
              <div className="full"><Field label="Instructions for the faculty member (optional)">
                <textarea rows={4} value={form.instructions} onChange={set('instructions')} placeholder="Add instructions for the faculty member" /></Field></div>
              {errors.form && <div className="full"><Notice tone="error">{errors.form}</Notice></div>}
              <div className="full btn-row"><button className="btn primary" disabled={busy}>{busy ? 'Assigning…' : 'Assign request'}</button>
                <button type="button" className="btn" onClick={() => { setForm(blank); setErrors({}); }}>Cancel</button></div>
            </form>
          </Card>

          <Card title="Overdue requests" actions={<Chip tone={late.length ? 'red' : 'grey'}>{late.length}</Chip>}>
            {late.length === 0 ? <p className="muted">No request is overdue.</p> : (
              <ul className="plain pending">{late.map((r) => <li key={r.id}><span><strong>{r.indicatorNo}</strong> {r.indicatorName}</span><span className="muted small">{r.facultyName}{r.facultyActive === false ? ' (inactive)' : ''}</span><DueCell r={r} /></li>)}</ul>
            )}
          </Card>
          <Card title="Pending requests" actions={<Chip tone="grey">{pending.length}</Chip>}>
            {pending.length === 0 ? <p className="muted">No pending requests.</p> : (
              <ul className="plain pending">{pending.map((r) => <li key={r.id}><span><strong>{r.indicatorNo}</strong> {r.indicatorName}</span><span className="muted small">{r.facultyName || 'Not assigned'} · due {fmtDate(r.dueDate)}</span><Chip>{r.review === 'Not reviewed' && r.fileCount === 0 ? 'Not submitted' : r.review}</Chip></li>)}</ul>
            )}
          </Card>
        </div>
        <div className="col-side">
          <Card title="What the faculty member will see">
            <ul className="bullets">
              <li>The request in their list, with the due date</li>
              <li>The required format of the indicator, with its template, sample and instructions</li>
              <li>Your instructions, if you wrote any</li>
            </ul>
            <p className="muted small">Faculty members only see the items assigned to them. {programName(pid)}.</p>
          </Card>
          <Card title="Recently assigned">
            {recent.length === 0 ? <p className="muted">No requests assigned yet.</p> : (
              <ul className="plain recent">{recent.map((r) => <li key={r.id}><strong>{r.indicatorNo} {r.indicatorName}</strong><span className="muted small">to {r.facultyName}, due {fmtDate(r.dueDate)} · assigned {fmtDate(r.assignedAt)}</span></li>)}</ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
