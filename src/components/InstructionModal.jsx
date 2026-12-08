import { useState } from 'react';
import { api } from '../api/index.js';
import { Field, Modal, useToast, notifyChanged } from '../ui.jsx';
import { fmtDate } from '../lib/fmt.js';

// FR-REM-002: the Program Head writes a correction instruction for returned evidence.
export default function InstructionModal({ request, onClose, onSaved }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const coordinatorRemark = request.remarks.filter((m) => m.kind === 'review').at(-1);

  async function save() {
    if (text.trim().length < 3) { setError('Write the correction instruction for the faculty member.'); return; }
    setBusy(true);
    try {
      await api.instruct(request.id, text);
      toast.success(`The instruction was sent to ${request.facultyName || 'the faculty member'}.`);
      notifyChanged();
      onSaved?.();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <Modal title={`Correction instruction for ${request.indicatorNo}`} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={save}>Send instruction</button></>}>
      <p><strong>{request.indicatorName}</strong> · {request.facultyName || 'No faculty member assigned'}</p>
      {coordinatorRemark && <p className="notice info">Coordinator remark ({fmtDate(coordinatorRemark.at)}): {coordinatorRemark.text}</p>}
      <Field label="Instruction for the faculty member" error={error}>
        <textarea rows={4} value={text} onChange={(e) => { setText(e.target.value); setError(''); }} placeholder="For example: coordinate with the laboratory custodian before uploading again." />
      </Field>
    </Modal>
  );
}
