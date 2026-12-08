import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog } from '../data.jsx';
import { Avatar, Card, ErrorBox, Legend, Page, Spinner, Stack, Stat, useAsync } from '../ui.jsx';
import { SemesterSelect } from '../components/common.jsx';
import { byArea, countBuckets, isToAssess, isWaiting, pct } from '../lib/stats.js';
import { fmtDate } from '../lib/fmt.js';
import { activityText } from './HeadDashboard.jsx';

export default function CoordinatorDashboard() {
  const { user } = useAuth();
  const { programs, semester, today, areasOf, programName } = useCatalog();
  const [programId, setProgramId] = useState(programs.find((p) => p.id === 'bsit')?.id || programs[0].id);
  const { data, error, reload } = useAsync(async () => {
    const [rows, activity] = await Promise.all([api.rows({ programId, semesterId: semester.id }), api.activity({ programId, semesterId: semester.id })]);
    return { rows, activity };
  }, [programId, semester.id]);
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const { rows, activity } = data;
  const reqs = rows.map((r) => r.request).filter(Boolean);
  const counts = countBuckets(rows);
  const waiting = reqs.filter(isWaiting);
  const toAssess = reqs.filter(isToAssess);
  const areas = byArea(rows, areasOf(programId));
  const open = {};
  for (const r of reqs.filter((x) => x.bucket !== 'Assessed')) {
    const k = r.facultyName || 'Not assigned';
    (open[k] ||= []).push(r);
  }

  return (
    <Page
      title="Program dashboard"
      subtitle={`${user.name} · ${programName(programId)} · ${semester.label}`}
      actions={<>
        <label className="inline-select"><span>Program</span>
          <select value={programId} onChange={(e) => setProgramId(e.target.value)}>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <SemesterSelect />
        <Link to="/review" className="btn primary">Open review queue</Link>
      </>}
    >
      <div className="stats">
        <Stat label="Waiting for your check" value={waiting.length} tone="amber" note="Complete and in the right format?" />
        <Stat label="To assess" value={toAssess.length} tone="blue" note="Evidence accepted, not assessed" />
        <Stat label="Returned" value={counts.Returned} tone="red" note="Waiting for new versions" />
        <Stat label="Assessed" value={counts.Assessed} tone="green" note={`${pct(counts.Assessed, rows.length)}% of ${rows.length} indicators`} />
      </div>
      <div className="cols">
        <div className="col-main">
          <Card title="Waiting for your check" actions={<span className="muted small">{waiting.length} submissions</span>}>
            {waiting.length === 0 ? <p className="muted">Nothing is waiting. New submissions will appear here.</p> : (
              <ul className="action-list">
                {waiting.map((r) => (
                  <li key={r.id}>
                    <div><strong>{r.indicatorNo} {r.indicatorName}</strong>
                      <p className="muted small">{r.facultyName} · {r.docState === 'Resubmitted' ? 'Resubmitted' : 'Submitted'} {fmtDate(r.submittedAt)}</p></div>
                    <Link className="btn" to={`/review/${r.id}`}>Review</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Progress by area">
            <ul className="areas">
              {areas.map(({ area, total, counts: c }) => (
                <li key={area.id}>
                  <div className="area-line"><strong>Area {area.no}: {area.name}</strong><span>{c.Assessed} / {total} assessed</span></div>
                  <Stack counts={c} total={total} />
                </li>
              ))}
            </ul>
            <Legend />
          </Card>
        </div>
        <div className="col-side">
          <Card title="Faculty with open items">
            {Object.keys(open).length === 0 ? <p className="muted">No open items.</p> : (
              <table className="table compact">
                <thead><tr><th>Faculty member</th><th>Open items</th><th>Oldest</th></tr></thead>
                <tbody>
                  {Object.entries(open).map(([name, list]) => {
                    const dated = list.filter((r) => r.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
                    return (
                      <tr key={name}>
                        <td>{name}</td><td>{list.length}</td>
                        <td>{dated ? (dated.dueDate < today ? <span className="red-text">Overdue since {fmtDate(dated.dueDate)}</span> : `Due ${fmtDate(dated.dueDate)}`) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
          <Card title="Recent activity">
            {activity.length === 0 ? <p className="muted">No activity yet.</p> : (
              <ul className="remarks">
                {activity.map((a) => (
                  <li key={a.id}><Avatar name={a.userName} /><div><p>{activityText(a, user)}</p><small className="muted">{fmtDate(a.at)}</small></div></li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
