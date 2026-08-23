/**
 * HEC Complexity Module (spec: complexity-routing)
 * Classifica a COMPLEXIDADE de um pedido dentro de uma mesma categoria:
 * low (barato/rápido) vs high (poderoso/caro).
 *
 * Sinais = keywords PT/EN (alta/baixa) + heurística de tamanho/estrutura.
 * score = (highHits) − (lowHits) + sizeScore
 * level = score > threshold ? 'high' : 'low'   (HEC_COMPLEXITY_THRESHOLD, default 0)
 *
 * Lições aplicadas (skill ai-model-routing):
 * - sem keywords curtas/ambíguas (lição "dragão"→"rag")
 * - sempre variantes sem acento (lição "acento em string")
 */

// ─── Sinais de ALTA complexidade ────────────────────────────────────────────
const HIGH_COMPLEXITY_KEYWORDS = [
  'complexo', 'complexa', 'complexidade', 'complex',
  'arquitetura', 'architecture', 'architectural',
  'refatorar', 'refatoração', 'refatoracao', 'refactor', 'refactoring',
  'migrar', 'migração', 'migracao', 'migrate', 'migration',
  'otimizar', 'otimização', 'otimizacao', 'optimize', 'optimization',
  'performance', 'desempenho',
  'escalar', 'escala', 'escalabilidade', 'scale', 'scalable', 'scaling',
  'concorrência', 'concorrencia', 'concurrency', 'thread', 'threads', 'async',
  'assíncrono', 'assincrono', 'race condition', 'deadlock',
  'distribuído', 'distribuido', 'distributed', 'microsserviços', 'microsservicos',
  'microservices', 'kafka', 'rabbitmq', 'redis', 'fila de mensagens', 'message queue',
  'pub/sub', 'pubsub',
  'debug', 'debugar', 'debugging', 'bug', 'bugs', 'memory leak', 'vazamento de memória',
  'vazamento de memoria',
  'segurança', 'seguranca', 'security', 'auth', 'autenticação', 'autenticacao',
  'autorização', 'autorizacao', 'criptografia', 'encryption', 'oauth', 'jwt',
  'transação', 'transacao', 'transaction', 'atomicidade', 'atomicity',
  'consistência', 'consistencia', 'eventual', 'acid',
  'do zero', 'from scratch', 'produção', 'producao', 'production', 'production-ready',
  'crítico', 'critico', 'mission-critical',
  'legado', 'legacy', 'monólito', 'monolito',
  'big-o', 'big o', 'complexidade algorítmica', 'complexidade algoritmica',
  'estrutura de dados', 'data structure', 'grafo', 'graph', 'árvore', 'arvore',
  'múltiplos arquivos', 'multiplos arquivos', 'vários arquivos', 'varios arquivos',
  'múltiplas classes', 'multiplas classes', 'integração', 'integracao', 'integration',
  'pipeline', 'ci/cd', 'cicd',
  'schema', 'banco de dados', 'database', 'query complexa', 'índice', 'indice',
  'replicação', 'replicacao', 'replication', 'sharding',
  'extenso', 'extensa', 'longo', 'longa', 'páginas', 'paginas', '200 páginas',
  'formal', 'demonstração', 'demonstracao', 'prova formal', 'rigoroso', 'rigorosa',
];

// ─── Sinais de BAIXA complexidade ───────────────────────────────────────────
const LOW_COMPLEXITY_KEYWORDS = [
  'simples', 'simple', 'simplesmente', 'básico', 'basico', 'basic',
  'rápido', 'rapido', 'quick', 'fast',
  'pequeno', 'pequena', 'small', 'tiny', 'curto',
  'uma função', 'uma funcao', 'um script', 'um endpoint', 'uma classe',
  'uma rota', 'uma tela', 'uma página', 'uma pagina',
  'formatar', 'format', 'renomear', 'rename', 'comentar', 'comment', 'indentar', 'indent',
  'hello world', 'exemplo', 'example', 'sample', 'snippet', 'template',
  'uma linha', 'one line', 'one-liner', 'trivial',
];

// Conectores de sequência (indicam multi-passo → complexidade)
const SEQUENCE_CONNECTORS = [
  'depois', 'em seguida', 'também', 'tambem', 'além disso', 'alem disso',
  'além de', 'alem de', 'and also', 'then',
];

function getThreshold() {
  const env = parseFloat(process.env.HEC_COMPLEXITY_THRESHOLD);
  return Number.isFinite(env) ? env : 0;
}

/**
 * Classifica a complexidade de um pedido.
 * @param {string} description
 * @returns {{ level: 'low'|'high', score: number, signals: { highHits: number, lowHits: number, sizeScore: number, wordCount: number, requirementCount: number, hasSequence: boolean } }}
 */
function classifyComplexity(description) {
  const lower = (description || '').toLowerCase();

  let highHits = 0;
  let lowHits = 0;
  for (const kw of HIGH_COMPLEXITY_KEYWORDS) if (lower.includes(kw)) highHits += 1;
  for (const kw of LOW_COMPLEXITY_KEYWORDS) if (lower.includes(kw)) lowHits += 1;

  // ── Heurística de tamanho/estrutura ──
  const words = lower.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // nº de requisitos (separadores comuns) — aproximação
  const parts = lower.split(/[;,]/).filter(s => s.trim().length > 0);
  const andJoins = (lower.match(/ e | also | também | tambem /g) || []).length;
  const requirementCount = Math.max(parts.length, andJoins + 1);

  const hasSequence = SEQUENCE_CONNECTORS.some(c => lower.includes(c));

  let sizeScore = 0;
  if (wordCount < 15) sizeScore -= 1;   // curto → tende a low
  if (wordCount > 60) sizeScore += 1;   // longo → tende a high
  if (requirementCount > 4) sizeScore += 1;
  if (hasSequence) sizeScore += 1;

  const score = highHits - lowHits + sizeScore;
  const level = score > getThreshold() ? 'high' : 'low';

  return {
    level,
    score,
    signals: { highHits, lowHits, sizeScore, wordCount, requirementCount, hasSequence }
  };
}

module.exports = { classifyComplexity, HIGH_COMPLEXITY_KEYWORDS, LOW_COMPLEXITY_KEYWORDS };
