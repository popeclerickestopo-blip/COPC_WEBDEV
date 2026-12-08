import { Link } from 'react-router-dom';
import { useCatalog } from '../data.jsx';
import { Chip } from '../ui.jsx';
import { daysLate, fmtDate, fmtSize } from '../lib/fmt.js';

export function SemesterSelect() {
  const { semesters, semester, setSemesterId } = useCatalog();
  return (
    <label className="inline-select">
      <span>Semester</span>
      <select value={semester.id} onChange={(e) => setSemesterId(e.target.value)}>
        {semesters.map((s) => <option key={s.id} value={s.id}>{s.label}{s.status === 'Closed' ? ' (closed)' : ''}</option>)}
      </select>
    </label>
  );
}

export function DueCell({ r }) {
  const { today } = useCatalog();
  if (!r.dueDate) return <span className="muted">No due date</span>;
  return (
    <span>{fmtDate(r.dueDate)}{r.overdue && <> <Chip tone="red">Overdue {daysLate(r.dueDate, today)}d</Chip></>}</span>
  );
}

// The three separate statuses of FR-STAT-001.
export function Statuses({ r }) {
  return (
    <>
      <td data-label="Document"><Chip>{r.docState}</Chip></td>
      <td data-label="Review"><Chip>{r.review}</Chip></td>
      <td data-label="Assessment"><Chip>{r.assessment}</Chip></td>
    </>
  );
}

export function RequestTable({ rows, action, empty = 'No requests yet.' }) {
  if (!rows.length) return <div className="empty"><strong>{empty}</strong></div>;
  return (
    <div className="table-wrap">
      <table className="table stack-sm">
        <thead><tr><th>No.</th><th>Request</th><th>Due</th><th>Document</th><th>Review</th><th>Assessment</th>{action && <th><span className="sr-only">Action</span></th>}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td data-label="No." className="no">{r.indicatorNo}</td>
              <td data-label="Request">
                <strong>{r.indicatorName}</strong>
                <small>{r.fileCount ? `${r.fileCount} file${r.fileCount > 1 ? 's' : ''}` : 'No file yet'}{r.facultyName ? ` · ${r.facultyName}` : ''}</small>
              </td>
              <td data-label="Due"><DueCell r={r} /></td>
              <Statuses r={r} />
              {action && <td className="actions">{action(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FileRow({ f, staged, onRemove }) {
  const meta = [staged ? 'New, ready to submit' : `Version ${f.version}`, !staged && fmtDate(f.uploadedAt), fmtSize(f.size)].filter(Boolean).join(' · ');
  return (
    <li className="file-row">
      <span className={`ext ${f.ext}`}>{f.ext?.toUpperCase().slice(0, 4)}</span>
      <div className="file-main"><strong>{f.name}</strong><small>{meta}{f.imported ? ` · Imported from ${f.source}` : ''}</small></div>
      <div className="file-chips">
        {staged ? <Chip tone="blue">New</Chip> : <Chip>{f.docStatus}</Chip>}
        {(staged ? f.dup : f.duplicate) && <Chip>Duplicate?</Chip>}
        {onRemove && <button className="btn small" onClick={onRemove} aria-label={`Remove ${f.name}`}>Remove</button>}
      </div>
    </li>
  );
}

// FR-DOC-006: the uploaded pictures placed in the required submission format.
export function FormattedPreview({ format, header, images, files }) {
  if (!images.length && !files.length) return <p className="muted small">Nothing to show yet. Add a picture or file to see the formatted submission.</p>;
  const pages = [];
  for (let i = 0; i < images.length; i += 2) pages.push(images.slice(i, i + 2));
  return (
    <div className="formatted">
      <div className="page-sheet">
        <p className="sheet-head">{header.program}<br />{header.semester} · {header.indicator}</p>
        {images.length > 0 ? (
          <div className="sheet-grid">
            {pages[0].map((im) => <figure key={im.name}><img src={im.thumb} alt={im.name} /><figcaption>{im.name}</figcaption></figure>)}
          </div>
        ) : (
          <ul className="sheet-files">{files.map((f) => <li key={f.name}>{f.name}</li>)}</ul>
        )}
      </div>
      <p className="muted small">
        {images.length > 0
          ? `Your pictures were placed in the required format automatically (${pages.length} page${pages.length > 1 ? 's' : ''}, ${format?.layout?.toLowerCase() || 'required layout'}).`
          : 'Your file is used as it is. Check that it follows the required format.'}
      </p>
    </div>
  );
}

export const Breadcrumb = ({ items }) => (
  <nav className="crumbs" aria-label="Breadcrumb">
    {items.map((i, n) => (i.to ? <span key={n}><Link to={i.to}>{i.label}</Link> / </span> : <span key={n}>{i.label}</span>))}
  </nav>
);
