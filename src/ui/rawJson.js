// Optional raw JSON view for reviewers (US-5.10). Closed by default; never the main view.
// Shows the payload after sensitive fields were removed.

import { el } from './dom.js';

export function renderRawJson({ clean }) {
  const pre = el('pre', {});
  const details = el('details', { class: 'card raw' },
    el('summary', {}, el('span', {}, 'View raw JSON ', el('span', { class: 'sub' }, '(as received, sensitive fields removed)'))),
    pre,
  );
  // Fill lazily so a large payload costs nothing until opened.
  details.addEventListener('toggle', () => {
    if (details.open && !pre.textContent) pre.textContent = JSON.stringify(clean.safe, null, 2);
  });
  return el('div', { id: 'raw' }, details);
}
