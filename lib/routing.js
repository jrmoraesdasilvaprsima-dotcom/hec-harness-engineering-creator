/**
 * HEC Routing Module
 * Classifies tasks, selects best model, tracks routing decisions.
 */

const metrics = require('./metrics');
const fs = require('fs');
const path = require('path');
const complexity = require('./complexity');

const CONFIG_FILE = path.join(__dirname, '..', 'config', 'routing-weights.json');

// ─── External weight loading ──────────────────────────────────────────────
// Allows auto-adjust to persist optimized weights without modifying source code.
function loadExternalWeights() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
    }
  } catch (e) {
    console.warn(`⚠ [routing] Could not load external weights: ${e.message}`);
  }
  return null;
}

function saveExternalWeights(weights) {
  const dir = path.dirname(CONFIG_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(weights, null, 2));
}

// Default category definitions
const DEFAULT_CATEGORIES = {
  reasoning: {
    keywords: ['math', 'logic', 'debug', 'analyze', 'prove', 'calcular', 'logica', 'provar', 'raciocinar', 'complexo', 'algoritmo', 'derivada', 'integral', 'teorema', 'equacao', 'somar', 'subtrair', 'multiplicar', 'dividir', 'quanto é', 'quanto e', 'vezes', 'matematica', 'aritmetica', 'calculo', 'resolver', 'multiplicado'],
    description: 'Matematica, logica, debugging complexo',
    defaultModel: 'gemini-claude-opus-4-5-thinking',
    fallbackModel: 'gpt-5.2',
    weight: { precision: 0.6, cost: 0.1, latency: 0.3 }
  },
  code: {
    keywords: ['code', 'function', 'refactor', 'implement', 'test', 'codigo', 'funcao', 'fun\u00e7\u00e3o', 'refatorar', 'implementar', 'testar', 'api', 'endpoint', 'componente', 'classe', 'rest'],
    description: 'Geracao, refatoracao, revisao de codigo',
    defaultModel: 'gemini-claude-sonnet-4-5',
    fallbackModel: 'gpt-5.1-codex',
    weight: { precision: 0.4, cost: 0.3, latency: 0.3 }
  },
  creative: {
    keywords: ['write', 'create', 'design', 'brainstorm', 'ui', 'ux', 'escrever', 'criar', 'layout', 'criativo', 'texto', 'conteudo', 'blog', 'post', 'copywrite', 'landing page', 'marketing'],
    description: 'Escrita, brainstorming, UI/UX',
    defaultModel: 'gemini-2.5-flash',
    fallbackModel: 'claude-haiku-4.5',
    weight: { precision: 0.2, cost: 0.3, latency: 0.5 }
  },
  simple: {
    keywords: ['format', 'search', 'list', 'sort', 'convert', 'formatar', 'buscar', 'listar', 'ordenar', 'converter', 'simples', 'rapido'],
    description: 'Formatacao, busca, comandos basicos',
    defaultModel: 'qwen3-coder-flash',
    fallbackModel: 'gpt-5-mini',
    weight: { precision: 0.1, cost: 0.5, latency: 0.4 }
  },
  analysis: {
    keywords: ['analyze data', 'document', 'report', 'review', 'audit', 'analisar', 'analisar dados', 'documento', 'relatorio', 'revisar', 'auditar', 'longo', 'extenso', 'analyse', 'logs', 'auditoria'],
    description: 'Analise de dados, logs, documentacao longa',
    defaultModel: 'gemini-2.5-pro',
    fallbackModel: 'gemini-3-pro-preview',
    weight: { precision: 0.3, cost: 0.2, latency: 0.5 }
  }
};

// ─── Build CATEGORIES: defaults merged with external weights ──────────────
const CATEGORIES = {};
const externalWeights = loadExternalWeights() || {};

for (const [slug, def] of Object.entries(DEFAULT_CATEGORIES)) {
  CATEGORIES[slug] = {
    ...def,
    weight: externalWeights[slug] || def.weight
  };
}

// ─── Keyword validation (fires at module load) ─────────────────────────────
// Prevents duplicate-keyword bugs that caused routing misclassification.
// Lessons learned: lessons.md → "Keyword duplicado em array" and "Acento em string"
(function validateKeywords() {
  const seen = {};
  for (const [cat, def] of Object.entries(CATEGORIES)) {
    for (const kw of def.keywords) {
      // Check duplicate within same category
      if (seen[kw] === cat) {
        console.warn(`⚠ [routing] Duplicate keyword "${kw}" in category "${cat}" — remove the duplicate`);
      }
      // Check same keyword across categories (ambiguous)
      if (seen[kw] && seen[kw] !== cat) {
        console.warn(`⚠ [routing] Keyword "${kw}" found in BOTH "${seen[kw]}" AND "${cat}" — ambiguous classification`);
      }
      seen[kw] = cat;
    }
  }
})();

const MODEL_CAPABILITIES = {
  'gemini-claude-opus-4-5-thinking': { context: 168000, reasoning: true, costPer1kTokens: 0.015, speedTier: 'slow' },
  'gemini-claude-sonnet-4-5': { context: 168000, reasoning: false, costPer1kTokens: 0.003, speedTier: 'fast' },
  'gemini-claude-sonnet-4-5-thinking': { context: 168000, reasoning: true, costPer1kTokens: 0.006, speedTier: 'medium' },
  'claude-haiku-4.5': { context: 168000, reasoning: false, costPer1kTokens: 0.001, speedTier: 'fast' },
  'gpt-5.2': { context: 107520, reasoning: true, costPer1kTokens: 0.01, speedTier: 'slow' },
  'gpt-5.1-codex': { context: 107520, reasoning: false, costPer1kTokens: 0.003, speedTier: 'fast' },
  'gpt-5.1-codex-max': { context: 107520, reasoning: true, costPer1kTokens: 0.008, speedTier: 'medium' },
  'gpt-5-mini': { context: 107520, reasoning: false, costPer1kTokens: 0.0005, speedTier: 'fast' },
  'gemini-2.5-flash': { context: 880964, reasoning: false, costPer1kTokens: 0.00015, speedTier: 'fast' },
  'gemini-2.5-pro': { context: 880964, reasoning: true, costPer1kTokens: 0.00125, speedTier: 'medium' },
  'gemini-3-flash-preview': { context: 880964, reasoning: true, costPer1kTokens: 0.0002, speedTier: 'fast' },
  'gemini-3-pro-preview': { context: 880964, reasoning: true, costPer1kTokens: 0.002, speedTier: 'medium' },
  'qwen3-coder-flash': { context: 880964, reasoning: false, costPer1kTokens: 0.0001, speedTier: 'fast' },
  'qwen3-coder-plus': { context: 880964, reasoning: true, costPer1kTokens: 0.0005, speedTier: 'medium' }
};

// Mapeamento categoria → combo no 9router (delega a seleção fina ao gateway).
// Bidimensional por complexidade: { category: { low: combo, high: combo } }.
// Combos usam APENAS modelos testados como disponíveis no 9router.
const CATEGORY_COMBOS = {
  reasoning: { low: 'reasoning-low', high: 'reasoning-high' },
  code:      { low: 'code-low', high: 'code-high' },
  creative:  { low: 'creative', high: 'creative' },
  simple:    { low: 'simple', high: 'simple' },
  analysis:  { low: 'analysis-low', high: 'analysis-high' }
};

// Delta de pesos por complexidade (modo score, sem combo).
// high → favorece precision (modelos reasoning/thinking); low → favorece custo/latência.
const COMPLEXITY_WEIGHT_DELTA = {
  high: { precision: 0.3, cost: -0.2, latency: -0.1 },
  low:  { precision: -0.2, cost: 0.2, latency: 0.2 }
};

// Resolve o nível de complexidade efetivo: flag/env > classificador.
function resolveComplexity(description, options = {}) {
  if (options.complexity === 'low' || options.complexity === 'high') return options.complexity;
  const env = process.env.HEC_COMPLEXITY;
  if (env === 'low' || env === 'high') return env;
  return complexity.classifyComplexity(description).level;
}

function classifyTask(description) {
  return classifyTaskWithConfidence(description).category;
}

// Classifica e retorna métricas de confiança (para o roteamento semântico G4).
// confidence = 0 quando nenhuma keyword bate (default) ou há empate no topo.
function classifyTaskWithConfidence(description) {
  const lower = description.toLowerCase();
  let bestCategory = 'code';
  let bestScore = 0;
  let secondScore = 0;

  // Padrão aritmético: dígito(s) + operador + dígito(s), ou "mais/menos/vezes/dividido por" entre números.
  // Ex.: "2 + 2", "quanto é 2 mais 2", "15 dividido por 3". Sinal forte de raciocínio matemático.
  const arithmeticPattern = /\d+\s*(?:[+\-*/x×÷]|mais|menos|vezes|dividido por)\s*\d+/i;

  for (const [cat, def] of Object.entries(CATEGORIES)) {
    let score = 0;
    for (const kw of def.keywords) {
      if (lower.includes(kw.toLowerCase())) score += 1;
    }
    if (cat === 'reasoning' && arithmeticPattern.test(lower)) {
      score += 2;
    }
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestCategory = cat;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  const gap = bestScore - secondScore;
  const confidence = bestScore === 0 ? 0 : (gap >= 1 ? 1 : 0.5);

  return { category: bestCategory, topScore: bestScore, secondScore, gap, confidence };
}

function selectModel(taskDescription, options = {}) {
  const category = options._forcedCategory || classifyTask(taskDescription);
  const catDef = CATEGORIES[category];
  const complexityLevel = resolveComplexity(taskDescription, options);

  // Modo combo: delega a seleção fina ao gateway (9router resolve o combo).
  // Retorna o combo correspondente à categoria+complexidade em vez de um modelo específico.
  if (options.useCombos) {
    const comboMap = CATEGORY_COMBOS[category] || {};
    const combo = comboMap[complexityLevel] || catDef.defaultModel;
    return {
      model: combo,
      category,
      complexity: complexityLevel,
      score: 1,
      candidates: [{ name: combo, score: 1, category, combo: true }],
      reasoning: `Categoria: ${category} | Complexidade: ${complexityLevel} | Combo: ${combo} (fallback gerenciado pelo gateway)`
    };
  }

  const history = metrics.getModelSummary();

  // Peso efetivo = peso da categoria + delta de complexidade (normalizado depois)
  const baseWeight = catDef.weight;
  const delta = COMPLEXITY_WEIGHT_DELTA[complexityLevel] || { precision: 0, cost: 0, latency: 0 };
  const rawWeight = {
    precision: Math.max(0, baseWeight.precision + delta.precision),
    cost: Math.max(0, baseWeight.cost + delta.cost),
    latency: Math.max(0, baseWeight.latency + delta.latency)
  };
  const wSum = rawWeight.precision + rawWeight.cost + rawWeight.latency || 1;
  const w = {
    precision: rawWeight.precision / wSum,
    cost: rawWeight.cost / wSum,
    latency: rawWeight.latency / wSum
  };

  // Check all available models
  const candidates = Object.entries(MODEL_CAPABILITIES)
    .filter(([name]) => !options.excludeModels || !options.excludeModels.includes(name))
    .map(([name, caps]) => {
      let precisionScore = caps.reasoning ? 0.8 : 0.6;
      let costScore = 1 - (caps.costPer1kTokens / 0.02);
      let latencyScore = caps.speedTier === 'fast' ? 1 : caps.speedTier === 'medium' ? 0.6 : 0.3;

      // Boost with historical data if available
      if (history[name]) {
        const h = history[name];
        const hPrecision = h.precision.reduce((s, v) => s + v, 0) / h.precision.length;
        const hLatency = h.latency.reduce((s, v) => s + v, 0) / h.latency.length;
        precisionScore = hPrecision;
        latencyScore = 1 - Math.min(hLatency / 30000, 1);
        costScore = 1 - Math.min((h.cost.reduce((s, v) => s + v, 0) / h.cost.length) / 0.1, 1);
      }

      const finalScore = (precisionScore * w.precision) + (costScore * w.cost) + (latencyScore * w.latency);

      return { name, score: finalScore, precision: precisionScore, cost: costScore, latency: latencyScore, capabilities: caps, category };
    })
    .sort((a, b) => b.score - a.score);

  if (candidates.length === 0) {
    return {
      model: catDef.defaultModel,
      category,
      complexity: complexityLevel,
      score: 0,
      candidates: [],
      reasoning: `Nenhum modelo disponivel, usando padrao: ${catDef.defaultModel}`
    };
  }

  const best = candidates[0];
  return {
    model: best.name,
    category,
    complexity: complexityLevel,
    score: best.score,
    precision: best.precision,
    cost: best.cost,
    latency: best.latency,
    candidates: candidates.slice(0, 5).map(c => ({ name: c.name, score: c.score, category: c.category })),
    reasoning: `Categoria: ${category} | Complexidade: ${complexityLevel} | Melhor: ${best.name} (score: ${(best.score * 100).toFixed(1)}%) | Historico: ${history[best.name] ? `${history[best.name].count} execucoes` : 'nenhum'}`
  };
}

function getCategoryDefinitions() {
  return Object.entries(CATEGORIES).map(([slug, def]) => ({
    slug,
    description: def.description,
    defaultModel: def.defaultModel,
    keywords: def.keywords.slice(0, 8)
  }));
}

// ─── Fallback chain (G1) ─────────────────────────────────────────────────────
// Retorna a lista ordenada e deduplicada de modelos a tentar em caso de falha:
// [modelo selecionado, ...candidatos (top-5), fallbackModel da categoria].
function getFallbackChain(taskDescription, options = {}) {
  const result = selectModel(taskDescription, options);
  const chain = [];
  const seen = new Set();

  const push = (name) => {
    if (name && !seen.has(name)) {
      seen.add(name);
      chain.push(name);
    }
  };

  // Modelo forçado via --model entra no topo da cadeia (se presente)
  push(options.model);
  push(result.model);
  for (const c of (result.candidates || [])) push(c.name);
  const catDef = CATEGORIES[result.category];
  if (catDef && catDef.fallbackModel) push(catDef.fallbackModel);

  return { chain, category: result.category, score: result.score, candidates: result.candidates };
}

function getModelCatalog() {
  return Object.entries(MODEL_CAPABILITIES).map(([name, caps]) => ({
    name,
    ...caps,
    contextLabel: caps.context >= 800000 ? `${(caps.context / 1000).toFixed(0)}k (extra grande)` : `${(caps.context / 1000).toFixed(0)}k`
  }));
}

module.exports = { classifyTask, classifyTaskWithConfidence, selectModel, getCategoryDefinitions, getModelCatalog, getFallbackChain, resolveComplexity, classifyComplexity: complexity.classifyComplexity, CATEGORIES, DEFAULT_CATEGORIES, CATEGORY_COMBOS, COMPLEXITY_WEIGHT_DELTA, loadExternalWeights, saveExternalWeights, CONFIG_FILE };
