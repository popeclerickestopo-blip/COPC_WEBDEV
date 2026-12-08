import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog } from '../data.jsx';
import { Avatar, Card, Chip, ErrorBox, Legend, Notice, Page, Spinner, Stack, Stat, useAsync } from '../ui.jsx';
import { DueCell, SemesterSelect } from '../components/common.jsx';
import InstructionModal from '../components/InstructionModal.jsx';
import { byArea, countBuckets, pct } from '../lib/stats.js';
import { fmtDate } from '../lib/fmt.js';

export function activityText(a, user) {
  const who = a.userId === user.id ? 'You' : a.userName;
  const no = a.indicatorNo;
  if (a.field === 'Evidence review') {
    if (a.to === 'Evidence accepted') return `${who} accepted ${no}`;
    if (a.to === 'Evidence returned') return `${who} returned ${no} with remarks`;
    if (a.to === 'Under review') return `${who} opened ${no} for review`;
    return `${no} went back to ${a.to}`;
  }
  if (a.field === 'Internal assessment') return `${who} set the assessment of ${no} to ${a.to}`;
  if (a.field === 'Document') return a.to === 'Superseded' ? `${no}: an earlier version was replaced` : `${who} ${a.to === 'Resubmitted' ? 'resubmitted' : 'submitted'} ${no}`;
  if (a.field === 'Assignment') return `${who} assigned ${no}`;
  return `${who} updated ${no}`;
}

export default function HeadDashboard() {
  const { user } = useAuth();
  const { semester, programName, areasOf } = useCatalog();
  const [instruct, setInstruct] = useState(null);
  const pid = user.programId;
  const { data, error, reload } = useAsync(async () => {
    if (!pid) return null;
    const [rows, activity] = await Promise.all([api.rows({ semesterId: semester.id }), api.activity({ semesterId: semester.id })]);
    return { rows, activity };
  }, [pid, semester.id]);

  if (!pid) return <Page title="Dashboard"><Notice tone="warn">No program is assigned to you yet. Ask the COPC Coordinator to assign you as Program Head.</Notice></Page>;
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const { rows, activity } = data;
  const reqs = rows.map((r) => r.request).filter(Boolean);
  const counts = countBuckets(rows);
  const late = reqs.filter((r) => r.overdue);
  const returned = reqs.filter((r) => r.review === 'Evidence returned');
  const follow = [...late, ...returned];
  const pending = reqs.filter((r) => r.bucket !== 'Assessed' && !r.overdue && r.review !== 'Evidence returned');
  const areas = byArea(rows, areasOf(pid));

  return (
    <Page title="Program dashboard" subtitle={`${user.name} · ${programName(pid)} · ${semester.label}`}
      actions={<><SemesterSelect /><Link to="/assign" className="btn primary">Assign a request</Link></>}>
      <div className="stats">
        <Stat label="Assessed" value={counts.Assessed} tone="green" note={`${pct(counts.Assessed, rows.length)}% of ${rows.length} indicators`} />
        <Stat label="Under review" value={counts['Under review']} tone="blue" note="With the Coordinator" />
        <Stat label="Returned" value={counts.Returned} tone="red" note="Waiting for new versions" />
        <Stat label="Overdue" value={late.length} tone="red" note="Past the due date, no file" />
      </div>
      <div className="cols">
        <div className="col-main">
          <Card title="Needs your follow-up" actions={<span className="muted small">{follow.length} requests</span>}>
            {follow.length === 0 ? <p className="muted">Nothing needs follow-up.</p> : (
              <ul className="action-list">
                {follow.map((r) => (
                  <li key={r.id}>
                    <div><strong>{r.indicatorNo} {r.indicatorName}</strong>
                      <p className="muted small">{r.facultyName || 'Not assigned'}{r.facultyActive === false ? ' (inactive account)' : ''} · <DueCell r={r} /> · {r.overdue ? <Chip tone="red">Overdue</Chip> : <Chip>Evidence returned</Chip>}</p></div>
                    {r.review === 'Evidence returned' && <button className="btn" onClick={() => setInstruct(r)}>Add instruction</button>}
                    {r.overdue && <Link to="/assign" className="btn">Reassign</Link>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Pending requests" actions={<span className="muted small">{pending.length} requests</span>}>
            {pending.length === 0 ? <p className="muted">No pending requests.</p> : (
              <ul className="plain pending">{pending.map((r) => <li key={r.id}><span><strong>{r.indicatorNo}</strong> {r.indicatorName}</span><span className="muted small">{r.facultyName || 'Not assigned'} · due {fmtDate(r.dueDate)}</span><Chip>{r.review}</Chip></li>)}</ul>
            )}
          </Card>
          <Card title="Progress by area">
            <ul className="areas">
              {areas.map(({ area, total, counts: c }) => (
                <li key={area.id}><div className="area-line"><strong>Area {area.no}: {area.name}</strong><span>{c.Assessed} / {total} assessed</span></div><Stack counts={c} total={total} /></li>
              ))}
            </ul>
            <Legend />
          </Card>
        </div>
        <div className="col-side">
          <Card title="Recent activity">
            {activity.length === 0 ? <p className="muted">No activity yet.</p> : (
              <ul className="remarks">{activity.map((a) => <li key={a.id}><Avatar name={a.userName} /><div><p>{activityText(a, user)}</p><small className="muted">{fmtDate(a.at)}</small></div></li>)}</ul>
            )}
          </Card>
        </div>
      </div>
      {instruct && <InstructionModal request={instruct} onClose={() => setInstruct(null)} onSaved={reload} />}
    </Page>
  );
}
