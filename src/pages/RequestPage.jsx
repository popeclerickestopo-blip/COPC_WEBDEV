import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { useCatalog } from '../data.jsx';
import { Card, Chip, ErrorBox, Modal, Notice, Page, Spinner, useAsync, useToast, notifyChanged } from '../ui.jsx';
import { Breadcrumb, FileRow, FormattedPreview } from '../components/common.jsx';
import { ALLOWED_EXT, IMAGE_EXT, MAX_BYTES, downloadBlob, extOf, prepareImage } from '../lib/files.js';
import { fmtDate } from '../lib/fmt.js';

const STEPS = ['Choose request', 'View format guide', 'Upload picture or file', 'Check format', 'Submit'];

export default function RequestPage() {
  const { id } = useParams();
  const toast = useToast();
  const { today } = useCatalog();
  const { data: r, error, reload } = useAsync(() => api.request(id), [id]);
  const [tab, setTab] = useState('picture');
  const [staged, setStaged] = useState([]);
  const [problems, setProblems] = useState([]);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [sample, setSample] = useState(false);
  const input = useRef(null);

  if (error && !r) return <ErrorBox error={error} onRetry={reload} />;
  if (!r) return <Spinner />;

  const stagedImages = staged.filter((s) => s.thumb);
  const currentImages = r.files.filter((f) => f.docStatus !== 'Superseded' && f.thumb);
  const dups = staged.filter((s) => s.dup);
  const step = staged.length === 0 ? 3 : agree ? 5 : 4;
  const returnedRemarks = r.remarks;

  async function addFiles(list) {
    const found = [];
    const bad = [];
    for (const f of [...list]) {
      const ext = extOf(f.name);
      const pictureTab = tab === 'picture';
      if (!ALLOWED_EXT.includes(ext)) bad.push(`${f.name}: the type ".${ext || '?'}" is not allowed. Use JPG, PNG, PDF, DOCX or XLSX.`);
      else if (pictureTab && !IMAGE_EXT.includes(ext)) bad.push(`${f.name}: this option takes pictures (JPG or PNG). Use "Upload a file" for documents.`);
      else if (!pictureTab && IMAGE_EXT.includes(ext)) bad.push(`${f.name}: this option takes PDF, Word or Excel files. Use "Upload a picture" for pictures.`);
      else if (f.size === 0) bad.push(`${f.name}: the file is empty.`);
      else if (f.size > MAX_BYTES) bad.push(`${f.name}: the file is larger than 10 MB.`);
      else found.push(f);
    }
    setProblems(bad);
    if (!found.length) return;
    const prepared = await Promise.all(found.map(async (f) => ({
      key: `${f.name}-${f.size}-${Math.random().toString(36).slice(2)}`, name: f.name, size: f.size, ext: extOf(f.name),
      ...(IMAGE_EXT.includes(extOf(f.name)) ? await prepareImage(f) : { hash: null, thumb: null }), dup: null,
    })));
    const next = [...staged, ...prepared];
    setStaged(next);
    try {
      const res = await api.checkDuplicates(id, next.map((s) => ({ name: s.name, hash: s.hash })));
      setStaged((cur) => cur.map((s) => ({ ...s, dup: res.find((x) => x.name === s.name)?.duplicateOf || null })));
    } catch (e) { toast.error(e.message); }
  }

  async function submit() {
    setBusy(true);
    try {
      const out = await api.upload(id, { files: staged.map(({ name, size, hash, thumb }) => ({ name, size, hash, thumb })) });
      setStaged([]);
      setAgree(false);
      setProblems(out.rejected.map((x) => `${x.name}: ${x.reason}`));
      toast.success('Evidence submitted. The Coordinator will check it.');
      reload();
      notifyChanged();
    } catch (e) {
      setProblems(e.rejected ? e.rejected.map((x) => `${x.name}: ${x.reason}`) : []);
      toast.error(e.message);
    } finally { setBusy(false); }
  }

  function template() {
    const f = r.format;
    const text = `${f.name}\r\n${f.layout}\r\n\r\nInstructions\r\n${f.instructions.map((i) => `- ${i}`).join('\r\n')}\r\n\r\nThis is a placeholder for ${f.template}.`;
    downloadBlob(`${f.template}.txt`, new Blob([text], { type: 'text/plain' }));
  }

  const header = { program: r.programName, semester: r.semester.label, indicator: `${r.indicatorNo} ${r.indicatorName}` };
  const previewImages = stagedImages.length ? stagedImages : currentImages;
  const previewFiles = staged.length ? staged.filter((s) => !s.thumb) : r.files.filter((f) => f.docStatus !== 'Superseded' && !f.thumb);

  return (
    <Page
      title={<>Submit evidence {' '}<Chip>{r.review}</Chip></>}
      subtitle={`${r.indicatorNo} ${r.indicatorName} · Area ${r.areaNo} · Due ${fmtDate(r.dueDate)}${r.overdue ? ` (overdue since ${fmtDate(r.dueDate)})` : ''}`}
    >
      <Breadcrumb items={[{ label: 'My requests', to: '/' }, { label: `${r.indicatorNo} ${r.indicatorName}` }]} />
      <ol className="stepper" aria-label="Steps">
        {STEPS.map((s, i) => <li key={s} className={i + 1 < step ? 'done' : i + 1 === step ? 'current' : ''} aria-current={i + 1 === step ? 'step' : undefined}><span>{i + 1}</span>{s}</li>)}
      </ol>
      {!r.canEdit && <Notice tone="warn">This semester is closed. Its records are read-only.</Notice>}

      <div className="cols">
        <div className="col-main">
          <Card title="Required format">
            <p><strong>{r.format?.name}</strong> <span className="muted">· {r.evidenceName}</span></p>
            <ul className="bullets">{r.format?.instructions.map((i) => <li key={i}>{i}</li>)}</ul>
            <div className="btn-row">
              <button className="btn" onClick={template}>Download template</button>
              <button className="btn" onClick={() => setSample(true)}>View sample</button>
            </div>
          </Card>

          <Card title="Upload evidence">
            <div className="tabs" role="tablist">
              {[['picture', 'Upload a picture', 'Take or choose a photo of the signed page or document. The system places it into the required format for you.'],
                ['file', 'Upload a file', 'Choose a PDF, Word or Excel file that already follows the required format.']].map(([k, t, d]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setProblems([]); }}><strong>{t}</strong><span>{d}</span></button>
              ))}
            </div>
            <div className={`dropzone${drag ? ' drag' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); if (r.canEdit) addFiles(e.dataTransfer.files); }}>
              <strong>{tab === 'picture' ? 'Drag pictures here to upload' : 'Drag a file here to upload'}</strong>
              <span className="muted small">{tab === 'picture' ? 'JPG or PNG. Several pictures can go into one document.' : 'PDF, DOCX or XLSX, up to 10 MB.'}</span>
              <input ref={input} type="file" hidden multiple={tab === 'picture'} accept={tab === 'picture' ? 'image/jpeg,image/png' : '.pdf,.docx,.xlsx'}
                onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
              <button className="btn primary" disabled={!r.canEdit} onClick={() => input.current.click()}>{tab === 'picture' ? 'Choose pictures' : 'Choose file'}</button>
            </div>
            {problems.length > 0 && <Notice tone="error"><ul className="plain">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}
            {dups.length > 0 && (
              <Notice tone="warn">
                Possible duplicate picture: {dups.map((d) => `${d.name} looks like ${d.dup}`).join('; ')}, already saved for this indicator. Check it before you submit. It was not rejected.
              </Notice>
            )}
          </Card>

          <Card title="Your files">
            <ul className="files">
              {staged.map((s) => <FileRow key={s.key} f={s} staged onRemove={() => setStaged((c) => c.filter((x) => x.key !== s.key))} />)}
              {r.files.map((f) => <FileRow key={f.id} f={f} />)}
            </ul>
            {!staged.length && !r.files.length && <p className="muted">No files yet.</p>}
            <p className="muted small">Earlier versions are kept. Only the newest version is reviewed.</p>
          </Card>
        </div>

        <div className="col-side">
          {(returnedRemarks.length > 0 || r.instructions) && (
            <Card title="Returned with remarks">
              <ul className="remarks plain">
                {returnedRemarks.map((m) => (
                  <li key={m.id}><p>{m.text}</p><small className="muted">{m.byName} ({m.kind === 'correction' ? 'Program Head, correction instruction' : 'COPC Coordinator'}) · {fmtDate(m.at)}</small></li>
                ))}
                {r.instructions && <li><p>{r.instructions}</p><small className="muted">Program Head, instructions with the request</small></li>}
              </ul>
            </Card>
          )}
          <Card title="Formatted submission">
            <FormattedPreview format={r.format} header={header} images={previewImages} files={previewFiles} />
          </Card>
          <Card title="Submit">
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>I checked that my document follows the required format.</span>
            </label>
            <button className="btn primary block" disabled={!staged.length || !agree || busy || !r.canEdit} onClick={submit}>{busy ? 'Submitting…' : 'Submit evidence'}</button>
            {!staged.length && <p className="muted small">Add a picture or file first.</p>}
            <p className="muted small">The Coordinator checks that it is complete and in the right format, then sets the review and the internal assessment.</p>
          </Card>
        </div>
      </div>

      {sample && (
        <Modal title={`Sample: ${r.format?.sample}`} onClose={() => setSample(false)} footer={<button className="btn" onClick={() => setSample(false)}>Close</button>}>
          <div className="page-sheet">
            <p className="sheet-head">{r.programName}<br />{r.semester.label} · {r.indicatorNo} {r.indicatorName}</p>
            <p className="muted small">{r.format?.layout}</p>
            <div className="sheet-grid"><figure><div className="ph" /><figcaption>Caption 1</figcaption></figure><figure><div className="ph" /><figcaption>Caption 2</figcaption></figure></div>
          </div>
          <p className="muted small">In the full system this opens the sample file the Coordinator uploaded with the format.</p>
        </Modal>
      )}
    </Page>
  );
}
