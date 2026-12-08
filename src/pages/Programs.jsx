import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { useCatalog } from '../data.jsx';
import { Card, ErrorBox, Legend, Page, Spinner, Stack, useAsync } from '../ui.jsx';
import { SemesterSelect } from '../components/common.jsx';
import { countBuckets, pct } from '../lib/stats.js';

export default function Programs() {
  const { programs, indicators, semester } = useCatalog();
  const { data, error, reload } = useAsync(() => api.requests({ semesterId: semester.id }), [semester.id]);
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  return (
    <Page title="Programs" subtitle={`${semester.label} · All programs`} actions={<SemesterSelect />}>
      <Card>
        <div className="table-wrap">
          <table className="table stack-sm">
            <thead><tr><th>Program</th><th>Program Head</th><th>Progress</th><th>Assessed</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {programs.map((p) => {
                const total = indicators.filter((i) => i.programId === p.id).length;
                const own = data.filter((r) => r.programId === p.id);
                const c = countBuckets(own);
                c['Not submitted'] = total - c.Assessed - c['Under review'] - c.Returned;
                return (
                  <tr key={p.id}>
                    <td data-label="Program"><strong>{p.name}</strong></td>
                    <td data-label="Program Head">{p.headName || <span className="muted">Not assigned</span>}</td>
                    <td data-label="Progress" className="wide-cell"><Stack counts={c} total={total} /></td>
                    <td data-label="Assessed">{c.Assessed} / {total} ({pct(c.Assessed, total)}%)</td>
                    <td className="actions"><Link className="btn small" to={`/programs/${p.id}`}>Open workspace</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Legend />
      </Card>
    </Page>
  );
}
