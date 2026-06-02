/**
 * HEC Dashboard Module
 * Generates the static HTML dashboard from metrics data.
 */

const fs = require('fs');
const path = require('path');
const metrics = require('./metrics');
const routing = require('./routing');

const DASHBOARD_FILE = path.join(__dirname, '..', 'dashboard', 'index.html');

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function generate() {
  const summary = metrics.getSummary();
  const recentTasks = metrics.getRecentTasks(20);
  const models = metrics.getModelSummary();
  const categories = metrics.getCategorySummary();
  const catDefs = routing.getCategoryDefinitions();

  // --- Build Model Bars (avoid nested backticks) ---
  let modelBarsHtml = '<div class="empty">Nenhum dado ainda. Execute <code>hec run "tarefa"</code> para comecar.</div>';
  const modelKeys = Object.keys(models);
  if (modelKeys.length > 0) {
    const sorted = modelKeys
      .map(name => ({ name, data: models[name] }))
      .sort((a, b) => {
        const ap = a.data.precision.reduce((s, v) => s + v, 0) / a.data.precision.length;
        const bp = b.data.precision.reduce((s, v) => s + v, 0) / b.data.precision.length;
        return bp - ap;
      });
    modelBarsHtml = '<div class="bar-chart">' +
      sorted.map(m => {
        const avg = (m.data.precision.reduce((s, v) => s + v, 0) / m.data.precision.length * 100).toFixed(1);
        return '<div class="bar-row"><div class="bar-label">' + esc(m.name) + '</div><div class="bar-track"><div class="bar-fill" style="width:' + avg + '%"></div></div><div class="bar-value">' + avg + '%</div></div>';
      }).join('\n        ') +
      '</div>';
  }

  // --- Build Category Rows ---
  let categoryRowsHtml = '';
  catDefs.forEach(cat => {
    const c = categories[cat.slug];
    const precision = c ? (c.precision.reduce((s, v) => s + v, 0) / c.precision.length * 100).toFixed(1) : '\u2014';
    const count = c ? c.count : 0;
    categoryRowsHtml += '<tr><td><span class="tag tag-' + esc(cat.slug) + '">' + esc(cat.slug) + '</span> ' + esc(cat.description) + '</td><td>' + precision + '%</td><td>' + count + '</td><td><code>' + esc(cat.defaultModel) + '</code></td></tr>\n          ';
  });

  // --- Build Model Stats Table ---
  let modelStatsHtml = '<div class="empty">Nenhum modelo com dados ainda.</div>';
  if (modelKeys.length > 0) {
    const sorted = modelKeys
      .map(name => ({ name, data: models[name] }))
      .sort((a, b) => {
        const ap = a.data.precision.reduce((s, v) => s + v, 0) / a.data.precision.length;
        const bp = b.data.precision.reduce((s, v) => s + v, 0) / b.data.precision.length;
        return bp - ap;
      });
    modelStatsHtml = '<table>\n      <tr><th>Modelo</th><th>Precisao</th><th>Custo Medio</th><th>Latencia</th><th>Tasks</th><th>Sucesso</th></tr>\n      ' +
      sorted.map(m => {
        const avgPrecision = (m.data.precision.reduce((s, v) => s + v, 0) / m.data.precision.length * 100).toFixed(1);
        const avgCost = (m.data.cost.reduce((s, v) => s + v, 0) / m.data.cost.length).toFixed(4);
        const avgLatency = (m.data.latency.reduce((s, v) => s + v, 0) / m.data.latency.length).toFixed(0);
        const passRate = m.data.count > 0 ? ((m.data.passed / m.data.count) * 100).toFixed(1) : '0.0';
        return '<tr><td>' + esc(m.name) + '</td><td>' + avgPrecision + '%</td><td>$' + avgCost + '</td><td>' + avgLatency + 'ms</td><td>' + m.data.count + '</td><td>' + passRate + '%</td></tr>';
      }).join('\n          ') +
      '\n    </table>';
  }

  // --- Build History Table ---
  let historyHtml = '<div class="empty">Nenhuma execucao registrada.</div>';
  if (recentTasks.length > 0) {
    historyHtml = '<table>\n      <tr><th>Data</th><th>Tarefa</th><th>Categoria</th><th>Modelo</th><th>Precisao</th><th>Custo</th><th>Latencia</th><th>Status</th></tr>\n      ' +
      recentTasks.map(t => {
        const ts = new Date(t.timestamp).toLocaleString('pt-BR');
        const desc = esc((t.taskDescription || '').substring(0, 60));
        const cat = esc(t.category || '-');
        const model = esc(t.model || '-');
        const precision = t.precision ? (t.precision * 100).toFixed(1) + '%' : '-';
        const cost = t.cost ? '$' + t.cost.toFixed(4) : '-';
        const latency = t.latencyMs ? t.latencyMs + 'ms' : '-';
        const status = t.passed ? '<span style="color:var(--success)">OK</span>' : '<span style="color:var(--danger)">FAIL</span>';
        return '<tr><td>' + ts + '</td><td>' + desc + '</td><td><span class="tag tag-' + cat + '">' + cat + '</span></td><td>' + model + '</td><td>' + precision + '</td><td>' + cost + '</td><td>' + latency + '</td><td>' + status + '</td></tr>';
      }).join('\n          ') +
      '\n    </table>';
  }

  // --- Status bar values ---
  const totalTasks = summary.totalTasks || 0;
  const avgPrecision = summary.totalTasks > 0 ? (summary.avgPrecision * 100).toFixed(1) + '%' : '-';
  const totalCost = summary.totalTasks > 0 ? '$' + summary.totalCost.toFixed(4) : '-';
  const avgLatency = summary.totalTasks > 0 ? summary.avgLatency.toFixed(0) + 'ms' : '-';
  const roiLabel = summary.passRate > 0.9 ? 'Excelente' : summary.passRate > 0.7 ? 'Bom' : summary.passRate > 0.5 ? 'Regular' : summary.totalTasks === 0 ? 'Aguardando dados' : 'Baixo';
  const roiColor = summary.passRate > 0.7 ? 'var(--success)' : summary.passRate > 0.5 ? 'var(--warn)' : 'var(--muted)';

  const html = '<!DOCTYPE html>\n' +
'<html lang="pt-BR">\n' +
'<head>\n' +
'<meta charset="UTF-8">\n' +
'<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
'<title>HEC - Harness Engineering Creator</title>\n' +
'<style>\n' +
'  :root {\n' +
'    --bg: #0f172a; --surface: #1e293b; --surface2: #334155;\n' +
'    --text: #f1f5f9; --muted: #94a3b8; --accent: #3b82f6;\n' +
'    --success: #22c55e; --warn: #eab308; --danger: #ef4444;\n' +
'    --radius: 12px;\n' +
'  }\n' +
'  * { margin: 0; padding: 0; box-sizing: border-box; }\n' +
'  body {\n' +
'    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n' +
'    background: var(--bg); color: var(--text); padding: 2rem;\n' +
'    line-height: 1.6;\n' +
'  }\n' +
'  .container { max-width: 1200px; margin: 0 auto; }\n' +
'  header {\n' +
'    display: flex; justify-content: space-between; align-items: center;\n' +
'    margin-bottom: 2rem; padding-bottom: 1rem;\n' +
'    border-bottom: 1px solid var(--surface2);\n' +
'  }\n' +
'  header h1 { font-size: 1.5rem; color: var(--accent); }\n' +
'  header span { color: var(--muted); font-size: 0.875rem; }\n' +
'  .status-bar {\n' +
'    display: flex; gap: 1rem; margin-bottom: 2rem;\n' +
'    padding: 1rem; background: var(--surface); border-radius: var(--radius);\n' +
'  }\n' +
'  .status-item { flex: 1; text-align: center; }\n' +
'  .status-value { font-size: 1.75rem; font-weight: 700; }\n' +
'  .status-label { font-size: 0.75rem; color: var(--muted); text-transform: uppercase; }\n' +
'  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 2rem; }\n' +
'  .card {\n' +
'    background: var(--surface); border-radius: var(--radius); padding: 1.5rem;\n' +
'  }\n' +
'  .card h2 { font-size: 1rem; margin-bottom: 1rem; color: var(--accent); }\n' +
'  table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }\n' +
'  th { text-align: left; color: var(--muted); padding: 0.5rem; border-bottom: 1px solid var(--surface2); font-weight: 500; }\n' +
'  td { padding: 0.5rem; border-bottom: 1px solid var(--surface2); }\n' +
'  .tag {\n' +
'    display: inline-block; padding: 0.125rem 0.5rem; border-radius: 4px;\n' +
'    font-size: 0.7rem; font-weight: 600;\n' +
'  }\n' +
'  .tag-reasoning { background: #3b0764; color: #d8b4fe; }\n' +
'  .tag-code { background: #1e3a5f; color: #93c5fd; }\n' +
'  .tag-creative { background: #14532d; color: #86efac; }\n' +
'  .tag-simple { background: #422006; color: #fde68a; }\n' +
'  .tag-analysis { background: #1c1917; color: #a8a29e; }\n' +
'  .tag-other { background: #1e293b; color: #94a3b8; }\n' +
'  code { background: var(--surface2); padding: 0.125rem 0.375rem; border-radius: 4px; font-size: 0.8rem; }\n' +
'  footer { text-align: center; color: var(--muted); font-size: 0.75rem; margin-top: 3rem; }\n' +
'  .empty { text-align: center; padding: 2rem 1rem; color: var(--muted); }\n' +
'  .bar-chart { margin-top: 1rem; }\n' +
'  .bar-row { display: flex; align-items: center; margin-bottom: 0.5rem; }\n' +
'  .bar-label { width: 140px; font-size: 0.75rem; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n' +
'  .bar-track { flex: 1; height: 16px; background: var(--surface2); border-radius: 4px; overflow: hidden; }\n' +
'  .bar-fill { height: 100%; background: linear-gradient(90deg, var(--accent), #6366f1); border-radius: 4px; }\n' +
'  .bar-value { width: 60px; text-align: right; font-size: 0.75rem; }\n' +
'  @media (max-width: 768px) { .grid { grid-template-columns: 1fr; } }\n' +
'</style>\n' +
'</head>\n' +
'<body>\n' +
'<div class="container">\n' +
'  <header>\n' +
'    <div>\n' +
'      <h1>\u26a1 Harness Engineering Creator</h1>\n' +
'      <span>Meta-harness \u00b7 Model Routing \u00b7 Precision/Cost/Latency/ROI</span>\n' +
'    </div>\n' +
'    <div style="font-size:0.75rem;color:var(--muted)">gerado em ' + new Date().toLocaleString('pt-BR') + '</div>\n' +
'  </header>\n' +
'\n' +
'  <div class="status-bar">\n' +
'    <div class="status-item"><div class="status-value" style="color:var(--success)">' + avgPrecision + '</div><div class="status-label">Precisao Media</div></div>\n' +
'    <div class="status-item"><div class="status-value" style="color:var(--warn)">' + totalCost + '</div><div class="status-label">Custo Total</div></div>\n' +
'    <div class="status-item"><div class="status-value">' + avgLatency + '</div><div class="status-label">Latencia Media</div></div>\n' +
'    <div class="status-item"><div class="status-value" style="color:var(--success)">' + totalTasks + '</div><div class="status-label">Total de Tasks</div></div>\n' +
'    <div class="status-item"><div class="status-value" style="color:' + roiColor + '">' + roiLabel + '</div><div class="status-label">ROI Score</div></div>\n' +
'  </div>\n' +
'\n' +
'  <div class="grid">\n' +
'    <div class="card"><h2>Precisao por Modelo</h2>' + modelBarsHtml + '</div>\n' +
'    <div class="card"><h2>Categorias</h2>\n' +
'      <table><tr><th>Categoria</th><th>Precisao</th><th>Tasks</th><th>Modelo Padrao</th></tr>' + categoryRowsHtml + '</table>\n' +
'    </div>\n' +
'  </div>\n' +
'\n' +
'  <div class="card" style="margin-bottom:2rem">\n' +
'    <h2>Desempenho por Modelo</h2>\n' + modelStatsHtml + '\n' +
'  </div>\n' +
'\n' +
'  <div class="card">\n' +
'    <h2>Historico Recente (ultimas ' + Math.min(totalTasks || 0, 20) + ')</h2>\n' + historyHtml + '\n' +
'  </div>\n' +
'\n' +
'  <footer>\n' +
'    HEC v1.0.0 \u00b7 Harness Engineering Creator \u00b7 Dados salvos em <code>metrics/history.json</code>\n' +
'  </footer>\n' +
'</div>\n' +
'</body>\n' +
'</html>';

  fs.writeFileSync(DASHBOARD_FILE, html);
  return DASHBOARD_FILE;
}

module.exports = { generate };
