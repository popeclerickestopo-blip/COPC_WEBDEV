import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { useCatalog } from '../data.jsx';
import { Chip, Empty, ErrorBox, Page, Spinner, useAsync } from '../ui.jsx';
import { SemesterSelect } from '../components/common.jsx';
import ReviewPanel from '../components/ReviewPanel.jsx';
import { isToAssess, isWaiting } from '../lib/stats.js';
import { fmtDate } from '../lib/fmt.js';

export default function ReviewQueue() {
  const { id } = useParams();
  const { semester, programs } = useCatalog();
  const { data, error, reload } = useAsync(() => api.requests({ semesterId: semester.id }), [semester.id]);
  const [tab, setTab] = useState('waiting');
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const waiting = data.filter(isWaiting);
  const toAssess = data.filter(isToAssess);
  const list = tab === 'waiting' ? waiting : toAssess;
  const many = new Set(data.map((r) => r.programId)).size > 1 || programs.length > 1;

  return (
    <Page title="Review queue" subtitle={`${semester.label} · Check evidence, then set the internal assessment`} actions={<SemesterSelect />}>
      <div className="split">
        <aside className="queue" aria-label="Submissions">
          <div className="tabs small" role="tablist">
            <button role="tab" aria-selected={tab === 'waiting'} className={tab === 'waiting' ? 'on' : ''} onClick={() => setTab('waiting')}>Waiting for your check ({waiting.length})</button>
            <button role="tab" aria-selected={tab === 'assess'} className={tab === 'assess' ? 'on' : ''} onClick={() => setTab('assess')}>To assess ({toAssess.length})</button>
          </div>
          {list.length === 0 ? <Empty title={tab === 'waiting' ? 'Nothing is waiting for your check' : 'Nothing is waiting for assessment'}>New submissions appear here.</Empty> : (
            <ul>
              {list.map((r) => (
                <li key={r.id}>
                  <Link to={`/review/${r.id}`} className={r.id === id ? 'on' : ''} aria-current={r.id === id ? 'true' : undefined}>
                    <strong>{r.indicatorNo} {r.indicatorName}</strong>
                    <small>{r.facultyName} · {r.docState === 'Resubmitted' ? 'Resubmitted' : 'Submitted'} {fmtDate(r.submittedAt)}{many ? ` · ${r.programName}` : ''}</small>
                    {r.review === 'Under review' && <Chip>Under review</Chip>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <div className="detail">
          {id ? <ReviewPanel id={id} onChanged={reload} /> : <Empty title="Select a submission">Choose an item on the left to review its evidence.</Empty>}
        </div>
      </div>
    </Page>
  );
}
