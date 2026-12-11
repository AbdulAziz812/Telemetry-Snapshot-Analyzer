// "Load new JSON" dialog: upload a file or paste text (US-2.2, US-2.3).
// The dialog only reads text; validation and the pipeline run in main.js.

import { el } from './dom.js';

const MAX_BYTES = 2 * 1024 * 1024;

export function openLoadDialog({ onSubmit, mode = 'both' }) {
  const paste = mode === 'paste';
  const error = el('div', { class: 'form-error', hidden: true, role: 'alert' });
  const textarea = el('textarea', { placeholder: 'Paste telemetry JSON here…', 'aria-label': 'Telemetry JSON', spellcheck: 'false' });
  const fileName = el('span', { class: 'kv-label' }, 'No file chosen');
  let fileSource = null;

  const fileInput = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > MAX_BYTES) return showError('File is larger than 2 MB.');
    textarea.value = await file.text();
    fileName.textContent = file.name;
    fileSource = file.name;
  });

  function showError(msg) {
    error.textContent = msg;
    error.hidden = false;
  }

  const dialog = el('dialog', { class: 'modal', 'aria-labelledby': 'load-title' },
    el('form', { method: 'dialog', class: 'modal-body' },
      el('h2', { id: 'load-title' }, paste ? 'Paste JSON' : 'Load new JSON'),
      el('p', {}, paste ? 'Paste a telemetry snapshot. The whole dashboard updates.' : 'Upload or paste a snapshot with the same shape as the API response. The whole dashboard updates.'),
      paste ? null : el('div', { class: 'drop' },
        el('button', { type: 'button', class: 'btn', onclick: () => fileInput.click() }, '⬆ Choose file'),
        fileName, fileInput),
      textarea,
      error,
      el('div', { class: 'modal-actions' },
        el('button', { type: 'button', class: 'btn', onclick: () => dialog.close() }, 'Cancel'),
        el('button', { type: 'submit', class: 'btn btn-primary', value: 'load' }, 'Load'),
      ),
    ),
  );

  dialog.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = textarea.value.trim();
    if (!text) return showError('Choose a file or paste JSON first.');
    const result = onSubmit(text, fileSource ?? 'pasted JSON');
    if (result?.ok) dialog.close();
    else showError(result?.message ?? 'Invalid file. Expected telemetry format.');
  });
  dialog.addEventListener('close', () => dialog.remove());

  document.body.append(dialog);
  dialog.showModal();
  textarea.focus();
}

/** Open the system file picker and load the chosen JSON file straight away. */
export function pickJsonFile({ onSubmit }) {
  const input = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    if (file.size > MAX_BYTES) return toast('File is larger than 2 MB.');
    const result = onSubmit(await file.text(), file.name);
    if (!result?.ok) toast(result?.message ?? 'Invalid file. Expected telemetry format.');
  });
  document.body.append(input);
  input.click();
}

export function toast(message) {
  const t = el('div', { class: 'toast', role: 'status' }, message);
  document.body.append(t);
  setTimeout(() => t.remove(), 5000);
}
