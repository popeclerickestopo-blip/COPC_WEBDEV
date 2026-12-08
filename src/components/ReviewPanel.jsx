import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { Card, Chip, ErrorBox, Notice, Segmented, Spinner, useToast, notifyChanged } from '../ui.jsx';
import { FileRow } from './common.jsx';
import { fmtDate, fmtDateTime } from '../lib/fmt.js';

// Review list and indicator evaluation for the COPC Coordinator (FR-REV, FR-REM-001, FR-ASM, FR-STAT-003).
export default function ReviewPanel({ id, onChanged }) {
  const toast = useToast();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const [complete, setComplete] = useState(null);
  const [formatOk, setFormatOk] = useState(null);
  const [remark, setRemark] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [older, setOlder] = useState(false);

  useEffect(() => {
    let live = true;
    setR(null); setError(null); setComplete(null); setFormatOk(null); setRemark(''); setFormError('');
    api.openForReview(id).then((d) => { if (live) { setR(d); onChanged?.(); notifyChanged(); } }, (e) => live && setError(e));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (error) return <ErrorBox error={error} />;
  if (!r) return <Spinner />;

  const current = r.files.filter((f) => f.docStatus !== 'Superseded');
  const earlier = r.files.filter((f) => f.docStatus === 'Superseded');
  const dupFiles = current.filter((f) => f.duplicate);
  const reviewing = r.review === 'Under review' && r.canEdit;
  const accepted = r.review === 'Evidence accepted';

  async function done(promise, message) {
    setBusy(true); setFormError('');
    try {
      setR(await promise);
      toast.success(message);
      onChanged?.(); notifyChanged();
    } catch (e) { setFormError(e.message); toast.error(e.message); } finally { setBusy(false); }
  }
  const accept = () => {
    if (complete !== true || formatOk !== true) { setFormError('Accept only evidence that is complete and in the required format. Answer both questions with Yes, or return it with a remark.'); return; }
    done(api.review(id, { decision: 'accept', complete, formatOk, remark }), 'Evidence accepted. You can now set the internal assessment.');
  };
  const giveBack = () => {
    if (remark.trim().length < 3) { setFormError('Write a remark that says what is missing, incomplete or incorrect.'); return; }
    done(api.review(id, { decision: 'return', remark }), 'Evidence returned to the faculty member with your remark.');
  };

  return (
    <div className="review">
      <div className="review-head">
        <div>
          <h2>{r.indicatorNo} {r.indicatorName}</h2>
          <p className="muted">{r.programName} · Area {r.areaNo} {r.areaName}<br />
            Submitted by {r.facultyName || 'Unknown'}{r.submittedAt ? ` on ${fmtDate(r.submittedAt)}` : ''} · Due {fmtDate(r.dueDate)}</p>
        </div>
        <Chip>{r.review}</Chip>
      </div>

      {dupFiles.length > 0 && (
        <Notice tone="warn">The system flagged a possible duplicate picture: {dupFiles.map((f) => `${f.name} looks like ${f.duplicateOf}`).join('; ')}. Check it before you accept.</Notice>
      )}

      <Card title="Requirement and evidence">
        <p>{r.requirementText}</p>
        <p className="muted small">Required format: {r.format?.name}</p>
        <ul className="files">{current.map((f) => <FileRow key={f.id} f={f} />)}</ul>
        {current.some((f) => f.thumb) && (
          <div className="thumbs" aria-label="Picture previews">
            {current.filter((f) => f.thumb).map((f) => <figure key={f.id}><img src={f.thumb} alt={f.name} /><figcaption>{f.name}</figcaption></figure>)}
          </div>
        )}
        {earlier.length > 0 && (
          <>
            <button className="link-btn" onClick={() => setOlder((o) => !o)}>{older ? 'Hide' : 'Show'} earlier versions ({earlier.length})</button>
            {older && <ul className="files">{earlier.map((f) => <FileRow key={f.id} f={f} />)}</ul>}
          </>
        )}
      </Card>

      {r.remarks.length > 0 && (
        <Card title="Remarks so far">
          <ul className="remarks plain">{r.remarks.map((m) => <li key={m.id}><p>{m.text}</p><small className="muted">{m.byName} ({m.kind === 'correction' ? 'Program Head' : 'Coordinator'}) · {fmtDate(m.at)}</small></li>)}</ul>
        </Card>
      )}

      <Card title="1. Evidence review">
        {!reviewing && (
          <Notice tone="info">
            {r.canEdit ? `This evidence is ${r.review}. ` : 'This semester is closed. '}
            {accepted ? 'A new version from the faculty member sends it back to Not reviewed.' : r.review === 'Evidence returned' ? 'It waits for a new version from the faculty member.' : ''}
          </Notice>
        )}
        <div className="question"><span id="q1">Is the submission complete?</span><Segmented label="Is the submission complete?" value={complete} onChange={setComplete} disabled={!reviewing} options={[{ value: true, label: 'Yes' }, { value: false, label: 'No' }]} /></div>
        <div className="question"><span id="q2">Does it follow the required format?</span><Segmented label="Does it follow the required format?" value={formatOk} onChange={setFormatOk} disabled={!reviewing} options={[{ value: true, label: 'Yes' }, { value: false, label: 'No' }]} /></div>
        <label className="field">
          <span className="field-label">Remarks</span>
          <textarea rows={3} value={remark} disabled={!reviewing} onChange={(e) => setRemark(e.target.value)} placeholder="Required when you return the evidence" />
        </label>
        {formError && <p className="field-error" role="alert">{formError}</p>}
        <div className="btn-row">
          <button className="btn primary" disabled={!reviewing || busy} onClick={accept}>Accept evidence</button>
          <button className="btn" disabled={!reviewing || busy} onClick={giveBack}>Return with remarks</button>
        </div>
        <p className="muted small">Returning sends the evidence back to the faculty member, who uploads a new version. The Program Head can add a correction instruction.</p>
      </Card>

      <Card title="2. Internal assessment" actions={!accepted && <span className="chip grey">Locked until the evidence is accepted</span>}>
        <Segmented label="Internal assessment" value={r.assessment} disabled={!accepted || !r.canEdit || busy}
          onChange={(v) => done(api.assess(id, { value: v }), `Internal assessment set to ${v}.`)}
          options={['Satisfied', 'Partially satisfied', 'Not satisfied'].map((v) => ({ value: v, label: v }))} />
        <p className="muted small">This is an internal result. It is not an official CHED finding of compliance. A new version of an accepted file returns the review to Not reviewed.</p>
      </Card>

      <Card title="Three statuses">
        <div className="trio">
          <div><span className="muted small">Document</span><Chip>{r.docState}</Chip></div>
          <div><span className="muted small">Evidence review</span><Chip>{r.review}</Chip></div>
          <div><span className="muted small">Internal assessment</span><Chip>{r.assessment}</Chip></div>
        </div>
      </Card>

      <Card title="Status history">
        {r.history.length === 0 ? <p className="muted">No changes yet.</p> : (
          <ol className="history">
            {r.history.map((h) => (
              <li key={h.id}>
                <time>{fmtDateTime(h.at)}</time>
                <div><strong>{h.field}:</strong> {h.from ? `${h.from} → ` : ''}{h.to}
                  <small className="muted"> · {h.userName}{h.remark ? ` · "${h.remark}"` : ''}</small></div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
