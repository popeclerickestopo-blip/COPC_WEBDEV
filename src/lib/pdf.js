// PDF output: the semester report (FR-REP-004) and the compiled documents (FR-REP-003).
// jsPDF is loaded only when a PDF is made, so it stays out of the first page load.
import { downloadBlob } from './files.js';

const NAVY = [0, 0, 128];
const M = 48; // page margin in points

async function newDoc() {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({ unit: 'pt', format: 'a4' });
}
const clip = (doc, text, width) => {
  const s = String(text ?? '');
  if (doc.getTextWidth(s) <= width) return s;
  let out = s;
  while (out.length > 1 && doc.getTextWidth(out + '…') > width) out = out.slice(0, -1);
  return out + '…';
};

export async function reportPdf({ filename, title, subtitle, areaRows, outstanding, note }) {
  const doc = await newDoc();
  const W = doc.internal.pageSize.getWidth();
  let y = M;
  const head = (t, size = 16) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(size); doc.setTextColor(...NAVY); doc.text(t, M, y); y += size + 8; };
  const body = () => { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(30, 30, 30); };
  const ensure = (h) => { if (y + h > doc.internal.pageSize.getHeight() - M) { doc.addPage(); y = M; } };

  head(title, 18);
  body();
  doc.text(subtitle, M, y); y += 24;

  head('Results by area', 13);
  body();
  const cols = [M, M + 230, M + 300, M + 370, M + 440, M + 500];
  doc.setFont('helvetica', 'bold');
  ['Area', 'Assessed', 'In review', 'Returned', 'Not subm.', 'Total'].forEach((t, i) => doc.text(t, cols[i], y));
  y += 6; doc.line(M, y, W - M, y); y += 14; body();
  for (const r of areaRows) {
    ensure(18);
    if (r.bold) doc.setFont('helvetica', 'bold'); else doc.setFont('helvetica', 'normal');
    [clip(doc, r.label, 215), r.a, r.u, r.r, r.n, r.t].forEach((t, i) => doc.text(String(t), cols[i], y));
    y += 16;
  }
  y += 12;
  ensure(40);
  head('Indicators that need attention', 13);
  body();
  if (!outstanding.length) { doc.text('None. Every indicator is assessed as Satisfied.', M, y); y += 16; }
  for (const o of outstanding) {
    ensure(46);
    doc.setFont('helvetica', 'bold');
    doc.text(clip(doc, `${o.no} ${o.name}`, W - 2 * M), M, y); y += 13;
    doc.setFont('helvetica', 'normal');
    doc.text(clip(doc, `Status: ${o.status}${o.remark ? ` | Remark: ${o.remark}` : ''}`, W - 2 * M), M, y); y += 18;
  }
  ensure(50);
  y += 8;
  doc.setFontSize(8.5); doc.setTextColor(90, 90, 90);
  doc.splitTextToSize(note, W - 2 * M).forEach((line) => { doc.text(line, M, y); y += 11; });
  downloadBlob(filename, doc.output('blob'));
}

export async function compilePdf({ filename, title, subtitle, docs }) {
  const doc = await newDoc();
  const W = doc.internal.pageSize.getWidth();
  let y = 120;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.setTextColor(...NAVY);
  doc.splitTextToSize(title, W - 2 * M).forEach((l) => { doc.text(l, M, y); y += 28; });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(60, 60, 60);
  doc.text(subtitle, M, y); y += 30;
  doc.text('Contents', M, y); y += 18;
  doc.setFontSize(10);
  docs.forEach((d, i) => {
    if (y > 780) { doc.addPage(); y = M; }
    doc.text(clip(doc, `${i + 1}. ${d.indicatorNo} ${d.indicatorName} - ${d.name} (version ${d.version})`, W - 2 * M), M, y); y += 15;
  });
  for (const d of docs) {
    doc.addPage();
    let py = M;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...NAVY);
    doc.text(clip(doc, `${d.indicatorNo} ${d.indicatorName}`, W - 2 * M), M, py); py += 20;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(40, 40, 40);
    doc.text(`File: ${d.name}  |  Version ${d.version}  |  Evidence accepted`, M, py); py += 20;
    if (d.thumb && /^data:image\/(jpeg|png)/.test(d.thumb)) {
      try {
        const props = doc.getImageProperties(d.thumb);
        const w = W - 2 * M;
        const h = Math.min(480, (props.height * w) / props.width);
        doc.addImage(d.thumb, props.fileType, M, py, w, h);
        continue;
      } catch { /* fall through to the note below */ }
    }
    doc.setTextColor(90, 90, 90);
    doc.text('The original file is kept in the evidence repository. Attach it behind this page when printing.', M, py);
  }
  downloadBlob(filename, doc.output('blob'));
}
