// DOM helpers. Text is always set with textContent, never innerHTML,
// so any JSON-derived string is escaped by construction (NFR-03).

import { formatNumber } from '../data/format.js';

/** el('div', { class: 'card' }, child, 'text', [more]) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Status pill: icon + text + colour (NFR-10). Title holds the reason. */
export function statusPill(status, labels, reason) {
  const meta = labels.statuses[status] ?? labels.statuses.missing;
  return el('span', { class: `pill tone-${meta.tone}`, title: reason ?? meta.text },
    el('span', { class: 'pi', 'aria-hidden': 'true' }, meta.icon), meta.text);
}

export function tonePill(tone, text, icon) {
  return el('span', { class: `pill tone-${tone}` }, icon ? el('span', { class: 'pi', 'aria-hidden': 'true' }, icon) : null, text);
}

/** Render a cleaned value: number + unit, or a flagged pill. */
export function valueNode(v, labels, { decimals = 2, binary } = {}) {
  if (!v || v.status === 'missing') {
    return statusPill('missing', labels, v?.reason);
  }
  let shown;
  const kind = binary ?? labels.fields[v.path]?.binary;
  if (kind && labels.binary[kind] && labels.binary[kind][String(v.value)] !== undefined) {
    shown = labels.binary[kind][String(v.value)];
  } else if (typeof v.value === 'number') {
    shown = formatNumber(v.value, decimals);
  } else {
    shown = String(v.value);
  }
  const main = el('span', { class: 'num' }, shown, v.unit && !kind ? el('span', { class: 'unit' }, ` ${v.unit}`) : null);
  if (v.status === 'ok') return main;
  return el('span', { class: 'val-flag' }, main, statusPill(v.status, labels, v.reason));
}

/** One label/value row. */
export function kvRow(label, valueEl) {
  return el('div', { class: 'kv-row' }, el('span', { class: 'kv-label' }, label), el('span', { class: 'kv-val' }, valueEl));
}

export function card(title, sub, ...body) {
  return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h2', {}, title), sub ? (sub instanceof Node ? sub : el('span', { class: 'sub' }, sub)) : null),
    ...body);
}
