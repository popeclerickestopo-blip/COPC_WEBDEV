import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog } from '../data.jsx';
import { Card, Chip, Empty, ErrorBox, Field, Legend, Modal, Notice, Page, Spinner, Stack, Stat, notifyChanged, useAsync, useToast } from '../ui.jsx';
import { Breadcrumb, SemesterSelect } from '../components/common.jsx';
import InstructionModal from '../components/InstructionModal.jsx';
import { byArea, countBuckets, pct } from '../lib/stats.js';
import { downloadCsv, extOf, IMAGE_EXT, prepareImage } from '../lib/files.js';
import { fmtDate } from '../lib/fmt.js';

const FILTERS = ['All', 'Assessed', 'Under review', 'Returned', 'Not submitted', 'Overdue'];

// Program workspace (Coordinator, all programs) and Program status (Program Head, own program, view only).
export default function ProgramWorkspace({ mode }) {
  const { user } = useAuth();
  const params = useParams();
  const { semester, areasOf, programName, programs } = useCatalog();
  const programId = mode === 'head' ? user.programId : params.programId;
  const [areaId, setAreaId] = useState(null);
  const [filter, setFilter] = useState('All');
  const [instruct, setInstruct] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { data: rows, error, reload } = useAsync(() => (programId ? api.rows({ programId, semesterId: semester.id }) : Promise.resolve(null)), [programId, semester.id]);

  if (!programId) return <Page title="Program status"><Notice tone="warn">No program is assigned to you yet. Ask the COPC Coordinator.</Notice></Page>;
  const program = programs.find((p) => p.id === programId);
  if (!program) return <Empty title="Program not found" />;
  if (error && !rows) return <ErrorBox error={error} onRetry={reload} />;
  if (!rows) return <Spinner />;

  const areas = byArea(rows, areasOf(programId));
  const area = areas.find((a) => a.area.id === areaId) || areas[0];
  const counts = countBuckets(rows);
  const overdue = rows.filter((r) => r.request?.overdue).length;
  const shown = (area?.rows || []).filter((r) => (filter === 'All' ? true : filter === 'Overdue' ? r.request?.overdue : r.bucket === filter));
  const head = mode === 'head';

  function exportRecord() {
    downloadCsv(`semester-record-${programId}.csv`, [
      ['No.', 'Indicator', 'Area', 'Responsible', 'Due', 'Files', 'Document status', 'Evidence review', 'Internal assessment', 'Last update'],
      ...rows.map((r) => [r.indicator.no, r.indicator.name, areas.find((a) => a.area.id === r.indicator.areaId)?.area.name, r.request?.facultyName || '', r.request?.dueDate || '',
        r.request?.fileCount || 0, r.request?.docState || 'Not submitted', r.request?.review || 'Not reviewed', r.request?.assessment || 'Not assessed', r.request?.lastUpdate || '']),
    ]);
  }

  return (
    <Page
      title={programName(programId)}
      subtitle={`${semester.label} · Program Head: ${program.headName || 'not assigned'}${head ? ' · View only' : ''}`}
      actions={<>
        <SemesterSelect />
        {head ? <Link to="/assign" className="btn primary">Assign a request</Link> : <>
          <button className="btn" onClick={exportRecord}>Export semester record</button>
          <button className="btn primary" onClick={() => setUploadOpen(true)}>Upload evidence</button>
        </>}
      </>}
    >
      {!head && <Breadcrumb items={[{ label: 'Programs', to: '/programs' }, { label: programName(programId) }]} />}
      <div className="stats five">
        <Stat label="Assessed" value={counts.Assessed} tone="green" note="Internal assessment set" />
        <Stat label="Under review" value={counts['Under review']} tone="blue" note="With the Coordinator" />
        <Stat label="Returned" value={counts.Returned} tone="red" note="Waiting for new versions" />
        {head ? <Stat label="Overdue" value={overdue} tone="red" note="Past the due date" /> : <Stat label="Not submitted" value={counts['Not submitted']} note="No file yet" />}
        <Stat label="Overall" value={`${pct(counts.Assessed, rows.length)}%`} tone="teal" note={`Assessed: ${counts.Assessed} of ${rows.length}`} />
      </div>

      <div className="workspace">
        <Card title="Areas" className="areas-card">
          <ul className="area-list">
            {areas.map(({ area: a, total, counts: c }) => (
              <li key={a.id}>
                <button className={a.id === area?.area.id ? 'on' : ''} onClick={() => { setAreaId(a.id); setFilter('All'); }}>
                  <span className="area-line"><strong>Area {a.no}: {a.name}</strong><span>{c.Assessed} / {total}</span></span>
                  <Stack counts={c} total={total} />
                </button>
              </li>
            ))}
          </ul>
          <Legend />
        </Card>

        <Card title={area ? `Area ${area.area.no}: ${area.area.name}` : 'Indicators'}
          actions={<label className="inline-select"><span>Show</span><select value={filter} onChange={(e) => setFilter(e.target.value)}>{FILTERS.map((f) => <option key={f}>{f}</option>)}</select></label>}>
          {shown.length === 0 ? <Empty title="No indicators match this filter" /> : (
            <div className="table-wrap">
              <table className="table stack-sm">
                <thead><tr><th>No.</th><th>Indicator</th><th>Files</th><th>Document</th><th>Review</th><th>Assessment</th><th>Updated</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>
                  {shown.map(({ indicator, request: r }) => (
                    <tr key={indicator.id}>
                      <td data-label="No." className="no">{indicator.no}</td>
                      <td data-label="Indicator"><strong>{indicator.name}</strong>
                        <small>{r ? `${r.facultyName || 'Not assigned'} · due ${fmtDate(r.dueDate)}${r.overdue ? ' · overdue' : ''}` : 'Not assigned yet'}</small></td>
                      <td data-label="Files">{r?.fileCount || 0}</td>
                      <td data-label="Document"><Chip>{r?.docState || 'Not submitted'}</Chip></td>
                      <td data-label="Review"><Chip>{r?.review || 'Not reviewed'}</Chip></td>
                      <td data-label="Assessment"><Chip>{r?.assessment || 'Not assessed'}</Chip></td>
                      <td data-label="Updated">{r ? fmtDate(r.lastUpdate) : '—'}</td>
                      <td className="actions">
                        {!head && r && r.fileCount > 0 && <Link className="btn small" to={`/review/${r.id}`}>Open</Link>}
                        {head && r?.review === 'Evidence returned' && <button className="btn small" onClick={() => setInstruct(r)}>Add instruction</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {head && <p className="muted small">You can see the status of every request in your program. Reviews and assessments are set by the Coordinator.</p>}
        </Card>
      </div>
      {instruct && <InstructionModal request={instruct} onClose={() => setInstruct(null)} onSaved={reload} />}
      {uploadOpen && <CoordinatorUpload rows={rows} onClose={() => setUploadOpen(false)} onDone={() => { reload(); notifyChanged(); }} />}
    </Page>
  );
}

// The Coordinator may upload evidence for any assigned request (permission matrix, Table 24).
function CoordinatorUpload({ rows, onClose, onDone }) {
  const toast = useToast();
  const options = rows.filter((r) => r.request && r.request.review !== 'Under review');
  const [id, setId] = useState(options[0]?.request.id || '');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!id) { setError('Choose a request.'); return; }
    if (!files.length) { setError('Choose at least one file.'); return; }
    setBusy(true);
    try {
      const payload = await Promise.all(files.map(async (f) => ({ name: f.name, size: f.size, ...(IMAGE_EXT.includes(extOf(f.name)) ? await prepareImage(f) : {}) })));
      const out = await api.upload(id, { files: payload });
      toast.success(out.rejected.length ? `Uploaded. ${out.rejected.length} file(s) were rejected.` : 'Evidence uploaded as a new version.');
      onDone();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Upload evidence" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>Upload</button></>}>
      {options.length === 0 ? <p className="muted">There are no requests to upload to.</p> : (
        <>
          <Field label="Request">
            <select value={id} onChange={(e) => setId(e.target.value)}>{options.map(({ request: r }) => <option key={r.id} value={r.id}>{r.indicatorNo} {r.indicatorName} ({r.facultyName || 'not assigned'})</option>)}</select>
          </Field>
          <Field label="Files" error={error} hint="JPG, PNG, PDF, DOCX or XLSX, up to 10 MB each.">
            <input type="file" multiple accept=".jpg,.jpeg,.png,.pdf,.docx,.xlsx" onChange={(e) => { setFiles([...e.target.files]); setError(''); }} />
          </Field>
        </>
      )}
    </Modal>
  );
}
