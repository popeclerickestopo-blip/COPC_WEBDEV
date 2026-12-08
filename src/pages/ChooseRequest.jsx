import { Link } from 'react-router-dom';
import { api } from '../api/index.js';
import { useCatalog } from '../data.jsx';
import { Card, ErrorBox, Page, Spinner, useAsync } from '../ui.jsx';
import { RequestTable, SemesterSelect } from '../components/common.jsx';

export default function ChooseRequest() {
  const { semester } = useCatalog();
  const { data, error, reload } = useAsync(() => api.requests({ semesterId: semester.id }), [semester.id]);
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const rank = (r) => (r.review === 'Evidence returned' ? 0 : r.overdue ? 1 : r.bucket === 'Not submitted' ? 2 : 3);
  const rows = [...data].sort((a, b) => rank(a) - rank(b) || a.indicatorNo.localeCompare(b.indicatorNo, undefined, { numeric: true }));
  return (
    <Page title="Submit evidence" subtitle="Step 1 of 5. Choose the request you want to answer. Returned and overdue requests come first." actions={<SemesterSelect />}>
      <Card>
        <RequestTable rows={rows} empty="No requests are assigned to you yet." action={(r) => <Link className="btn small primary" to={`/requests/${r.id}`}>{r.fileCount ? 'Open' : 'Upload'}</Link>} />
      </Card>
    </Page>
  );
}
