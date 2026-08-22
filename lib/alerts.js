/**
 * HEC Alerts Module (G7)
 * Detecta transições de estado (online↔offline) entre probes e registra alertas.
 */

const fs = require('fs');
const path = require('path');

const ALERTS_FILE = process.env.HEC_ALERTS_FILE || path.join(__dirname, '..', 'metrics', 'alerts.log');

/**
 * Compara dois snapshots de estado { modality: online } e retorna as transições.
 * @param {Object} previous — { modality: boolean }
 * @param {Object} current  — { modality: boolean }
 * @returns {Array} transições [{ modality, from: 'online'|'offline', to: 'online'|'offline', timestamp }]
 */
function diffStates(previous, current) {
  const transitions = [];
  const allKeys = new Set([...Object.keys(previous || {}), ...Object.keys(current || {})]);
  for (const key of allKeys) {
    const before = previous?.[key] ? 'online' : 'offline';
    const after = current?.[key] ? 'online' : 'offline';
    if (before !== after) {
      transitions.push({ modality: key, from: before, to: after, timestamp: new Date().toISOString() });
    }
  }
  return transitions;
}

function logAlert(transition) {
  try {
    const dir = path.dirname(ALERTS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const line = JSON.stringify(transition);
    fs.appendFileSync(ALERTS_FILE, line + '\n');
  } catch (_e) {
    // fail-open: alerta não deve quebrar o watchdog
  }
}

module.exports = { diffStates, logAlert, ALERTS_FILE };
