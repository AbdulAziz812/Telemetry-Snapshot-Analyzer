// Site and communication group (US-5.2).

import { get } from '../data/clean.js';
import { el, card, kvRow, valueNode, tonePill } from './dom.js';

const NODES = ['node_gtw_status', 'node_ats_status', 'node_pmm_status', 'node_ful_status', 'node_bim_status', 'node_bam_status', 'snmp_status'];
const SENSORS = ['door1_status', 'door_db_status', 'fuel_enclosure', 'e_fence_alarm', 'smoke', 'water', 'atw_vibration_1', 'atw_vibration_2', 'rectifier_lock_status', 'rectifier_door_status'];

function nodeTile(v, labels) {
  const meta = labels.fields[v.path] ?? {};
  let pill;
  if (v.status === 'missing') pill = tonePill('none', 'No data', '–');
  else if (v.value === 1) pill = tonePill('ok', 'Online', '✓');
  else if (v.value === 0) pill = tonePill('bad', 'Offline', '✕');
  else pill = tonePill('code', `Code ${v.value}`, '?');
  return el('div', { class: 'tile' }, el('span', { class: 't-label' }, meta.label ?? v.path), pill);
}

export function renderSiteComm({ clean, alarms, labels }) {
  const f = clean.fields;
  const comm = get(f, 'comm_status');
  const commMeta = labels.commStatus[comm.value] ?? labels.commStatus._default;

  // SIM state comes from the alarms in this snapshot, not a hardcoded value.
  const simAlarm = alarms.find((a) => /\bsim\b/i.test(a.threshold ?? ''));

  return el('div', { id: 'site' }, card('Site & communication', 'Gateway link and node health',
    el('div', { class: 'kv' },
      kvRow('Communication', tonePill(commMeta.tone, commMeta.text, commMeta.tone === 'ok' ? '●' : '!')),
      kvRow('Data missing', valueNode(get(f, 'data_miss_status'), labels)),
      kvRow('Site outage', valueNode(get(f, 'site_outage_status'), labels)),
      kvRow('Time since update', valueNode(get(f, 'time_diff'), labels, { decimals: 0 })),
      kvRow('SIM', simAlarm ? tonePill(simAlarm.severityTone, simAlarm.threshold, '!') : el('span', { class: 'nodata' }, 'No SIM alarm')),
    ),
    el('h3', { class: 'subhead' }, 'Nodes'),
    el('div', { class: 'tiles' }, NODES.map((k) => nodeTile(get(f, k), labels))),
    el('h3', { class: 'subhead' }, 'Physical sensors'),
    el('div', { class: 'kv' }, SENSORS.map((k) => kvRow(labels.fields[k]?.label ?? k, valueNode(get(f, k), labels, { decimals: 0 })))),
  ));
}
