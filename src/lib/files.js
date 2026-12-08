// Picture helpers: a small thumbnail and a 64-bit average hash used by the duplicate check (FR-DOC-005).
export const ALLOWED_EXT = ['jpg', 'jpeg', 'png', 'pdf', 'docx', 'xlsx'];
export const IMAGE_EXT = ['jpg', 'jpeg', 'png'];
export const MAX_BYTES = 10 * 1024 * 1024;

export const extOf = (name) => (name.includes('.') ? name.split('.').pop().toLowerCase() : '');

export async function prepareImage(file) {
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 8;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 8, 8);
    const d = ctx.getImageData(0, 0, 8, 8).data;
    const gray = [];
    for (let i = 0; i < 64; i++) gray.push(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
    const mean = gray.reduce((a, b) => a + b, 0) / 64;
    const bits = gray.map((v) => (v >= mean ? '1' : '0')).join('');
    let hash = '';
    for (let i = 0; i < 64; i += 4) hash += parseInt(bits.slice(i, i + 4), 2).toString(16);
    const w = 240;
    const h = Math.max(1, Math.round((img.height * w) / img.width));
    const t = document.createElement('canvas');
    t.width = w;
    t.height = h;
    t.getContext('2d').drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    return { hash, thumb: t.toDataURL('image/jpeg', 0.7) };
  } catch {
    return { hash: null, thumb: null };
  }
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  downloadBlob(filename, new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
}
