/**
 * HEC Semantic Routing Module (G4)
 * Classificador complementar: quando o keyword matching tem baixa confiança,
 * usa um modelo barato do próprio gateway para classificar a intenção.
 *
 * Configuração:
 *   HEC_SEMANTIC_ROUTING — "1" ativa (default desligado).
 *   HEC_SEMANTIC_MODEL   — modelo barato para classificar (default kr/claude-haiku-4.5).
 */

const http = require('http');
const https = require('https');

const DEFAULT_SEMANTIC_MODEL = 'kr/claude-haiku-4.5';

const CATEGORIES_LIST = ['reasoning', 'code', 'creative', 'simple', 'analysis'];

function isEnabled() {
  return process.env.HEC_SEMANTIC_ROUTING === '1';
}

function getSemanticModel() {
  return process.env.HEC_SEMANTIC_MODEL || DEFAULT_SEMANTIC_MODEL;
}

// Prompt de classificação em JSON estrito (categoria + complexidade)
function buildPrompt(description) {
  return [
    'Classifique a seguinte solicitação em EXATAMENTE uma destas categorias:',
    '- reasoning: matemática, lógica, debugging, prova, cálculo, algoritmo complexo',
    '- code: programação, código, refatoração, implementação, API, teste',
    '- creative: escrita criativa, marketing, design, brainstorm, conteúdo',
    '- simple: formatação, busca, listar, ordenar, converter, tarefa trivial',
    '- analysis: análise de dados, relatório, revisão, auditoria, logs, documentos longos',
    '',
    'Também classifique a COMPLEXIDADE da solicitação:',
    '- low: simples, trivial, boilerplate, uma função, um script, formatação',
    '- high: complexo, arquitetura, refatoração grande, concorrência, distribuído, migração, otimização',
    '',
    'Responda SOMENTE com um JSON no formato {"category":"<categoria>","complexity":"low"}.',
    '',
    `Solicitação: "${description}"`
  ].join('\n');
}

/**
 * Classifica a intenção via modelo barato do gateway.
 * Retorna { category, complexity } ou null em caso de falha.
 */
function classifySemantic(description) {
  return new Promise((resolve) => {
    if (!isEnabled()) return resolve(null);

    const executor = require('./executor');
    const target = executor.parseExecutorUrl();
    const client = target.protocol === 'https' ? https : http;
    const authHeader = executor.getExecutorApiKey() ? { 'Authorization': 'Bearer ' + executor.getExecutorApiKey() } : {};

    const payload = JSON.stringify({
      model: getSemanticModel(),
      messages: [{ role: 'user', content: buildPrompt(description) }],
      max_tokens: 50,
      temperature: 0,
      stream: false
    });

    const req = client.request({
      hostname: target.hostname,
      port: target.port,
      path: target.path + '/v1/chat/completions',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader, 'Content-Length': Buffer.byteLength(payload) },
      timeout: 15000
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.message?.content || '';
          const catMatch = content.match(/reasoning|code|creative|simple|analysis/);
          const cxMatch = content.match(/"complexity"\s*:\s*"(low|high)"/i) || content.match(/\b(low|high)\b/);
          const category = catMatch && CATEGORIES_LIST.includes(catMatch[0]) ? catMatch[0] : null;
          const complexity = cxMatch && ['low', 'high'].includes(cxMatch[1].toLowerCase()) ? cxMatch[1].toLowerCase() : null;
          if (category) {
            resolve({ category, complexity });
          } else {
            resolve(null);
          }
        } catch (_e) {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.write(payload);
    req.end();
  });
}

module.exports = { classifySemantic, isEnabled, getSemanticModel, CATEGORIES_LIST };
