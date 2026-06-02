/**
 * Seed test data into HEC metrics for demo purposes.
 */
const path = require('path');
const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');

const testTasks = [
  { taskDescription: 'Refatorar funcao de autenticacao', category: 'code', model: 'gemini-claude-sonnet-4-5', precision: 0.92, cost: 0.0032, latencyMs: 3842, tokensIn: 1542, tokensOut: 423, passed: true },
  { taskDescription: 'Calcular complexidade algoritmo quicksort', category: 'reasoning', model: 'gemini-claude-opus-4-5-thinking', precision: 0.97, cost: 0.0150, latencyMs: 12450, tokensIn: 3200, tokensOut: 850, passed: true },
  { taskDescription: 'Criar layout responsivo para dashboard', category: 'creative', model: 'gemini-2.5-flash', precision: 0.85, cost: 0.0015, latencyMs: 2100, tokensIn: 890, tokensOut: 1200, passed: true },
  { taskDescription: 'Formatar arquivo JSON para CSV', category: 'simple', model: 'qwen3-coder-flash', precision: 0.95, cost: 0.0003, latencyMs: 850, tokensIn: 320, tokensOut: 180, passed: true },
  { taskDescription: 'Analisar logs de erro do servidor', category: 'analysis', model: 'gemini-2.5-pro', precision: 0.93, cost: 0.0028, latencyMs: 5670, tokensIn: 4200, tokensOut: 890, passed: true },
  { taskDescription: 'Implementar endpoint de pagamento', category: 'code', model: 'gpt-5.1-codex', precision: 0.88, cost: 0.0045, latencyMs: 5200, tokensIn: 2100, tokensOut: 650, passed: true },
  { taskDescription: 'Debug memory leak no modulo de cache', category: 'reasoning', model: 'gemini-claude-opus-4-5-thinking', precision: 0.96, cost: 0.0180, latencyMs: 15300, tokensIn: 4800, tokensOut: 1200, passed: true },
  { taskDescription: 'Criar documentacao da API REST', category: 'creative', model: 'claude-haiku-4.5', precision: 0.82, cost: 0.0008, latencyMs: 1800, tokensIn: 650, tokensOut: 980, passed: true },
  { taskDescription: 'Ordenar lista de usuarios por nome', category: 'simple', model: 'gpt-5-mini', precision: 0.98, cost: 0.0004, latencyMs: 720, tokensIn: 280, tokensOut: 120, passed: true },
  { taskDescription: 'Revisar relatorio de auditoria', category: 'analysis', model: 'gemini-3-pro-preview', precision: 0.91, cost: 0.0040, latencyMs: 7200, tokensIn: 5600, tokensOut: 1400, passed: true },
  { taskDescription: 'Criar componente React de formulario', category: 'code', model: 'gemini-claude-sonnet-4-5', precision: 0.94, cost: 0.0038, latencyMs: 4200, tokensIn: 1800, tokensOut: 720, passed: true },
  { taskDescription: 'Gerar grafico de vendas por mes', category: 'creative', model: 'gemini-2.5-flash', precision: 0.79, cost: 0.0012, latencyMs: 1950, tokensIn: 760, tokensOut: 940, passed: true },
  { taskDescription: 'Converter dados para formato ISO', category: 'simple', model: 'qwen3-coder-flash', precision: 0.97, cost: 0.0002, latencyMs: 610, tokensIn: 190, tokensOut: 85, passed: true },
  { taskDescription: 'Analisar metricas de performance do sistema', category: 'analysis', model: 'gemini-2.5-pro', precision: 0.89, cost: 0.0035, latencyMs: 8100, tokensIn: 6200, tokensOut: 1100, passed: false },
  { taskDescription: 'Resolver conflito de merge no git', category: 'code', model: 'gemini-claude-sonnet-4-5', precision: 0.77, cost: 0.0029, latencyMs: 3500, tokensIn: 1400, tokensOut: 520, passed: true },
];

// Recalculate model and category aggregates
const models = {};
const categories = {};

testTasks.forEach(t => {
  const ts = new Date(Date.now() - Math.random() * 7 * 24 * 3600000).toISOString();
  t.timestamp = ts;
  t.taskId = 'task_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

  // Model aggregates
  const m = t.model || 'unknown';
  if (!models[m]) models[m] = { precision: [], cost: [], latency: [], count: 0, passed: 0 };
  models[m].precision.push(t.precision || 0);
  models[m].cost.push(t.cost || 0);
  models[m].latency.push(t.latencyMs || 0);
  models[m].count++;
  if (t.passed) models[m].passed++;

  // Category aggregates
  const c = t.category || 'other';
  if (!categories[c]) categories[c] = { precision: [], cost: [], latency: [], count: 0, passed: 0 };
  categories[c].precision.push(t.precision || 0);
  categories[c].cost.push(t.cost || 0);
  categories[c].latency.push(t.latencyMs || 0);
  categories[c].count++;
  if (t.passed) categories[c].passed++;
});

const data = {
  tasks: testTasks,
  models,
  categories,
  lastUpdated: new Date().toISOString(),
  version: '1.0.0'
};

require('fs').writeFileSync(METRICS_FILE, JSON.stringify(data, null, 2));
console.log('✅ Dados de teste inseridos: ' + testTasks.length + ' tarefas');
console.log('  Execute: hec dashboard --generate');
console.log('  Execute: hec metrics');
console.log('  Execute: hec report');
