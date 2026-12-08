import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { useAuth } from '../auth.jsx';
import { useCatalog } from '../data.jsx';
import { Avatar, Card, ErrorBox, Legend, Page, Spinner, Stack, Stat, useAsync } from '../ui.jsx';
import { RequestTable, SemesterSelect } from '../components/common.jsx';
import { countBuckets } from '../lib/stats.js';
import { fmtDate, ROLE_LABEL } from '../lib/fmt.js';

export default function FacultyDashboard() {
  const { user } = useAuth();
  const { semester } = useCatalog();
  const { data, error, reload } = useAsync(() => api.requests({ semesterId: semester.id }), [semester.id]);
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const counts = countBuckets(data);
  const returned = data.filter((r) => r.review === 'Evidence returned');
  const late = data.filter((r) => r.overdue);
  const needs = data.filter((r) => r.review === 'Evidence returned' || r.overdue);
  const programs = [...new Set(data.map((r) => r.programName))].join(', ');
  const remarks = data.flatMap((r) => r.remarks.map((m) => ({ ...m, no: r.indicatorNo }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);

  return (
    <Page
      title="My requests"
      subtitle={`${user.name}${programs ? ` · ${programs}` : ''} · ${semester.label}`}
      actions={<><SemesterSelect /><Link to="/submit" className="btn primary">Submit evidence</Link></>}
    >
      <div className="stats">
        <Stat label="Assigned to me" value={data.length} note="Requests from the Program Head" />
        <Stat label="Needs your action" value={needs.length} tone="red" note={`${returned.length} returned, ${late.length} overdue`} />
        <Stat label="Under review" value={counts['Under review']} tone="blue" note="With the Coordinator" />
        <Stat label="Assessed" value={counts.Assessed} tone="green" note="Internal assessment set" />
      </div>

      <div className="cols">
        <div className="col-main">
          <Card title="Needs your action">
            {needs.length === 0 ? <p className="muted">Nothing is waiting for you. Well done.</p> : (
              <ul className="action-list">
                {needs.map((r) => (
                  <li key={r.id}>
                    <div>
                      <strong>{r.indicatorNo} {r.indicatorName}</strong>
                      <p className="muted small">
                        {r.review === 'Evidence returned'
                          ? (r.remarks.filter((m) => m.kind === 'review').at(-1)?.text || 'Evidence returned.')
                          : `No file uploaded yet. Due ${fmtDate(r.dueDate)}.`}
                      </p>
                    </div>
                    <Link to={`/requests/${r.id}`} className="btn">{r.review === 'Evidence returned' ? 'Fix and resubmit' : 'Upload'}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="All my requests" actions={<span className="muted small">{data.length} requests</span>}>
            <RequestTable rows={data} empty="No requests are assigned to you yet." action={(r) => <Link className="link" to={`/requests/${r.id}`}>Open</Link>} />
          </Card>
        </div>
        <div className="col-side">
          <Card title="Status of my requests">
            <Stack counts={counts} total={data.length} />
            <Legend />
          </Card>
          <Card title="Remarks and instructions">
            {remarks.length === 0 ? <p className="muted">No remarks yet.</p> : (
              <ul className="remarks">
                {remarks.map((m) => (
                  <li key={m.id}>
                    <Avatar name={m.byName} />
                    <div><strong>{m.byName} <span className="muted">({ROLE_LABEL[m.role === 'head' ? 'head' : 'coordinator']})</span></strong>
                      <p>on {m.no}: {m.text}</p><small className="muted">{fmtDate(m.at)}</small></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
