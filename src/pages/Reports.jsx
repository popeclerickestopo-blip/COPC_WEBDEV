import { useState } from 'react';
import { api } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog } from '../data.jsx';
import { Card, Chip, ErrorBox, Notice, Page, Spinner, Stat, useAsync, useToast } from '../ui.jsx';
import { SemesterSelect } from '../components/common.jsx';
import { byArea, countBuckets, pct } from '../lib/stats.js';
import { downloadCsv } from '../lib/files.js';
import { compilePdf, reportPdf } from '../lib/pdf.js';
import { fmtDate } from '../lib/fmt.js';

const NOTE = 'Statuses and assessments are internal. They are based on what authorized users entered, so Satisfied is not an official finding of compliance.';

export default function Reports() {
  const { user } = useAuth();
  const toast = useToast();
  const { programs, semester, areasOf, programName } = useCatalog();
  const head = user.role === 'head';
  const [programId, setProgramId] = useState(head ? user.programId : programs.find((p) => p.id === 'bsit')?.id || programs[0].id);
  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState('');
  const pid = head ? user.programId : programId;
  const { data: rows, error, reload } = useAsync(() => (pid ? api.rows({ programId: pid, semesterId: semester.id }) : Promise.resolve(null)), [pid, semester.id]);

  if (!pid) return <Page title="Semester reports"><Notice tone="warn">No program is assigned to you yet. Ask the COPC Coordinator.</Notice></Page>;
  if (error && !rows) return <ErrorBox error={error} onRetry={reload} />;
  if (!rows) return <Spinner />;

  const areas = byArea(rows, areasOf(pid));
  const counts = countBuckets(rows);
  const label = `${programName(pid)} · ${semester.label}`;
  const outstanding = rows.filter((r) => r.bucket !== 'Assessed' || r.request?.assessment !== 'Satisfied').map((r) => ({
    no: r.indicator.no, name: r.indicator.name,
    status: r.bucket === 'Assessed' ? r.request.assessment : r.bucket === 'Returned' ? 'Evidence returned' : r.request?.overdue ? 'Overdue, not submitted' : r.bucket === 'Not submitted' ? 'Not submitted' : 'Under review',
    remark: r.request?.remarks.at(-1)?.text || '',
  }));
  const areaRows = [
    ...areas.map(({ area, total, counts: c }) => ({ label: `Area ${area.no}: ${area.name}`, a: c.Assessed, u: c['Under review'], r: c.Returned, n: c['Not submitted'], t: total })),
    { label: 'Whole program', bold: true, a: counts.Assessed, u: counts['Under review'], r: counts.Returned, n: counts['Not submitted'], t: rows.length },
  ];

  const csv = () => downloadCsv(`report-${pid}-${semester.id}.csv`, [
    ['No.', 'Indicator', 'Area', 'Document status', 'Evidence review', 'Internal assessment', 'Latest remark'],
    ...rows.map((r) => [r.indicator.no, r.indicator.name, areas.find((a) => a.area.id === r.indicator.areaId)?.area.name, r.request?.docState || 'Not submitted',
      r.request?.review || 'Not reviewed', r.request?.assessment || 'Not assessed', r.request?.remarks.at(-1)?.text || '']),
  ]);
  async function pdf() {
    setBusy('pdf');
    try { await reportPdf({ filename: `report-${pid}-${semester.id}.pdf`, title: 'Semester report', subtitle: label, areaRows, outstanding, note: NOTE }); }
    catch { toast.error('The PDF could not be made. Try again.'); } finally { setBusy(''); }
  }
  async function compile() {
    const chosen = areas.filter(({ area }) => picked[area.id]);
    setBusy('compile');
    try {
      const reqs = chosen.flatMap(({ rows: own }) => own.map((r) => r.request).filter((r) => r && r.review === 'Evidence accepted'));
      const details = await Promise.all(reqs.map((r) => api.request(r.id)));
      const docs = details.flatMap((d) => d.files.filter((f) => f.docStatus !== 'Superseded').map((f) => ({ ...f, indicatorNo: d.indicatorNo, indicatorName: d.indicatorName })));
      if (!docs.length) { toast.error('The selected areas have no accepted documents yet.'); return; }
      await compilePdf({ filename: `compiled-${pid}.pdf`, title: `Compiled documents: ${programName(pid)}`, subtitle: semester.label, docs });
      toast.success(`${docs.length} document${docs.length > 1 ? 's' : ''} compiled into one PDF. The originals are kept.`);
    } catch (e) { toast.error(e.message || 'The PDF could not be made.'); } finally { setBusy(''); }
  }
  const acceptedIn = (own) => own.filter((r) => r.request?.review === 'Evidence accepted').length;

  return (
    <Page title="Semester reports" subtitle={head ? 'Status and assessment results for your program' : 'Status and assessment results per program and semester'}
      actions={<>
        <button className="btn" onClick={csv}>Export CSV</button>
        <button className="btn primary" onClick={pdf} disabled={busy === 'pdf'}>{busy === 'pdf' ? 'Making PDF…' : 'Export PDF'}</button>
      </>}>
      <div className="filters">
        <label className="field"><span className="field-label">Program</span>
          <select value={pid} disabled={head} onChange={(e) => { setProgramId(e.target.value); setPicked({}); }}>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <SemesterSelect />
      </div>
      <div className="stats">
        <Stat label="Assessed" value={counts.Assessed} tone="green" note={`${pct(counts.Assessed, rows.length)}% of ${rows.length} indicators`} />
        <Stat label="Under review" value={counts['Under review']} tone="blue" note="With the Coordinator" />
        <Stat label="Returned" value={counts.Returned} tone="red" note="Waiting for new versions" />
        <Stat label="Not submitted" value={counts['Not submitted']} note="No file yet" />
      </div>
      <div className="cols">
        <div className="col-main">
          <Card title="Results by area">
            <div className="table-wrap">
              <table className="table numbers">
                <thead><tr><th>Area</th><th>Assessed</th><th>In review</th><th>Returned</th><th>Not submitted</th><th>Total</th></tr></thead>
                <tbody>{areaRows.map((r) => <tr key={r.label} className={r.bold ? 'total' : ''}><td>{r.label}</td><td>{r.a}</td><td>{r.u}</td><td>{r.r}</td><td>{r.n}</td><td>{r.t}</td></tr>)}</tbody>
              </table>
            </div>
          </Card>
          <Card title="Indicators that need attention" actions={<Chip tone={outstanding.length ? 'yellow' : 'green'}>{outstanding.length}</Chip>}>
            {outstanding.length === 0 ? <p className="muted">Every indicator is assessed as Satisfied.</p> : (
              <div className="table-wrap">
                <table className="table stack-sm">
                  <thead><tr><th>No.</th><th>Indicator</th><th>Status</th><th>Latest remark</th></tr></thead>
                  <tbody>{outstanding.map((o) => <tr key={o.no}><td data-label="No." className="no">{o.no}</td><td data-label="Indicator">{o.name}</td><td data-label="Status"><Chip>{o.status === 'Overdue, not submitted' ? 'Overdue' : o.status}</Chip></td><td data-label="Remark">{o.remark || <span className="muted">None</span>}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </Card>
          <Card title="All indicators">
            <details><summary>Show the three statuses of each of the {rows.length} indicators</summary>
              <div className="table-wrap">
                <table className="table stack-sm compact">
                  <thead><tr><th>No.</th><th>Indicator</th><th>Document</th><th>Review</th><th>Assessment</th><th>Updated</th></tr></thead>
                  <tbody>{rows.map((r) => <tr key={r.indicator.id}><td data-label="No." className="no">{r.indicator.no}</td><td data-label="Indicator">{r.indicator.name}</td>
                    <td data-label="Document"><Chip>{r.request?.docState || 'Not submitted'}</Chip></td><td data-label="Review"><Chip>{r.request?.review || 'Not reviewed'}</Chip></td>
                    <td data-label="Assessment"><Chip>{r.request?.assessment || 'Not assessed'}</Chip></td><td data-label="Updated">{r.request ? fmtDate(r.request.lastUpdate) : '—'}</td></tr>)}</tbody>
                </table>
              </div>
            </details>
          </Card>
        </div>
        <div className="col-side">
          {!head && (
            <Card title="Compile documents into one PDF">
              <ul className="plain checks">
                {areas.map(({ area, rows: own }) => (
                  <li key={area.id}><label className="check"><input type="checkbox" checked={!!picked[area.id]} onChange={(e) => setPicked((p) => ({ ...p, [area.id]: e.target.checked }))} />
                    <span>Area {area.no}: {area.name}, accepted documents <span className="muted">({acceptedIn(own)})</span></span></label></li>
                ))}
              </ul>
              <button className="btn block" disabled={!Object.values(picked).some(Boolean) || busy === 'compile'} onClick={compile}>{busy === 'compile' ? 'Compiling…' : 'Compile selected into PDF'}</button>
              <p className="muted small">Only accepted documents in their current version are included.</p>
            </Card>
          )}
          <Card title="About this report"><p className="muted">{NOTE}</p></Card>
        </div>
      </div>
    </Page>
  );
}
