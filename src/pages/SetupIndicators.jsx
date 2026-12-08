import { useState } from 'react';
import { api } from '../api/index.js';
import { useCatalog, useData } from '../data.jsx';
import { Card, Empty, Field, Modal, Page, notifyChanged, useToast } from '../ui.jsx';
import { Breadcrumb } from '../components/common.jsx';
import { byNo } from '../../shared/store.js';

// Program setup: programs, areas, indicators and their evidence items (FR-PROG-001 to 003, FR-REQ-001).
export default function SetupIndicators() {
  const toast = useToast();
  const cat = useCatalog();
  const { reload } = useData();
  const [programId, setProgramId] = useState(cat.programs[0].id);
  const [modal, setModal] = useState(null);
  const areas = cat.areasOf(programId);
  const done = (msg) => () => { toast.success(msg); reload(); notifyChanged(); setModal(null); };

  return (
    <Page title="Programs, areas and indicators" subtitle="Add and update what each program must show. Each indicator has one required evidence item with a required format."
      actions={<>
        <label className="inline-select"><span>Program</span><select value={programId} onChange={(e) => setProgramId(e.target.value)}>{cat.programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <button className="btn" onClick={() => setModal({ type: 'program' })}>Add program</button>
        <button className="btn" onClick={() => setModal({ type: 'program', item: cat.programs.find((p) => p.id === programId) })}>Rename program</button>
        <button className="btn primary" onClick={() => setModal({ type: 'area' })}>Add area</button>
      </>}>
      <Breadcrumb items={[{ label: 'Setup', to: '/setup' }, { label: 'Programs, areas and indicators' }]} />
      {areas.length === 0 && <Empty title="This program has no areas yet">Use Add area to start.</Empty>}
      {areas.map((a) => {
        const inds = cat.indicatorsOf(a.id).sort((x, y) => byNo(x.no, y.no));
        return (
          <Card key={a.id} title={`Area ${a.no}: ${a.name}`} actions={<span><button className="btn small" onClick={() => setModal({ type: 'area', item: a })}>Edit area</button> <button className="btn small primary" onClick={() => setModal({ type: 'indicator', area: a })}>Add indicator</button></span>}>
            {inds.length === 0 ? <p className="muted">No indicators yet.</p> : (
              <div className="table-wrap">
                <table className="table stack-sm compact">
                  <thead><tr><th>No.</th><th>Indicator</th><th>Required evidence item</th><th>Required format</th><th><span className="sr-only">Edit</span></th></tr></thead>
                  <tbody>{inds.map((i) => {
                    const ev = cat.evidenceItems.find((e) => e.indicatorId === i.id);
                    return <tr key={i.id}><td data-label="No." className="no">{i.no}</td><td data-label="Indicator">{i.name}</td><td data-label="Evidence">{ev?.name}</td><td data-label="Format">{cat.formatName(ev?.formatId)}</td>
                      <td className="actions"><button className="btn small" onClick={() => setModal({ type: 'indicator', area: a, item: i, ev })}>Edit</button></td></tr>;
                  })}</tbody>
                </table>
              </div>
            )}
          </Card>
        );
      })}
      {modal?.type === 'program' && <ProgramModal item={modal.item} onClose={() => setModal(null)} onSaved={done('Program saved.')} />}
      {modal?.type === 'area' && <AreaModal item={modal.item} programId={programId} onClose={() => setModal(null)} onSaved={done('Area saved.')} />}
      {modal?.type === 'indicator' && <IndicatorModal {...modal} formats={cat.formats} onClose={() => setModal(null)} onSaved={done('Indicator saved.')} />}
    </Page>
  );
}

function useSave(fn, onSaved) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return { error, setError, busy, save: async () => { setBusy(true); try { await fn(); onSaved(); } catch (e) { setError(e.message); } finally { setBusy(false); } } };
}
const Foot = ({ onClose, s }) => <><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={s.busy} onClick={s.save}>Save</button></>;

function ProgramModal({ item, onClose, onSaved }) {
  const [name, setName] = useState(item?.name || '');
  const s = useSave(() => api.saveProgram({ ...(item ? { id: item.id } : {}), name }), onSaved);
  return <Modal title={item ? 'Rename program' : 'Add program'} onClose={onClose} footer={<Foot onClose={onClose} s={s} />}>
    {s.error && <div className="notice error" role="alert">{s.error}</div>}
    <Field label="Program name"><input value={name} onChange={(e) => { setName(e.target.value); s.setError(''); }} /></Field></Modal>;
}
function AreaModal({ item, programId, onClose, onSaved }) {
  const [no, setNo] = useState(item?.no || '');
  const [name, setName] = useState(item?.name || '');
  const s = useSave(() => api.saveArea({ ...(item ? { id: item.id } : {}), programId, no, name }), onSaved);
  return <Modal title={item ? 'Edit area' : 'Add area'} onClose={onClose} footer={<Foot onClose={onClose} s={s} />}>
    {s.error && <div className="notice error" role="alert">{s.error}</div>}
    <Field label="Area number" hint="For example VII"><input value={no} onChange={(e) => setNo(e.target.value)} /></Field>
    <Field label="Area name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field></Modal>;
}
function IndicatorModal({ item, area, ev, formats, onClose, onSaved }) {
  const [v, setV] = useState({ no: item?.no || '', name: item?.name || '', evidenceName: ev?.name || '', formatId: ev?.formatId || formats[0].id });
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const s = useSave(() => api.saveIndicator({ ...(item ? { id: item.id } : {}), areaId: area.id, ...v }), onSaved);
  return <Modal title={`${item ? 'Edit' : 'Add'} indicator in Area ${area.no}`} onClose={onClose} footer={<Foot onClose={onClose} s={s} />}>
    {s.error && <div className="notice error" role="alert">{s.error}</div>}
    <Field label="Indicator number" hint="For example 4.10"><input value={v.no} onChange={set('no')} /></Field>
    <Field label="Indicator name"><input value={v.name} onChange={set('name')} /></Field>
    <Field label="Required evidence item"><input value={v.evidenceName} onChange={set('evidenceName')} placeholder="Signed syllabus (PDF)" /></Field>
    <Field label="Required format"><select value={v.formatId} onChange={set('formatId')}>{formats.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field></Modal>;
}
