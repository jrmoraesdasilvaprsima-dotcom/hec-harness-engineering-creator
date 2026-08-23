/**
 * Tests for lib/routing.js
 * Tests task classification, model selection, and catalog.
 */
const { describe, it } = require('node:test');
const assert = require('node:assert');

const routing = require('../lib/routing');

describe('routing.js — classifyTask()', () => {
  it('should classify reasoning tasks', () => {
    assert.strictEqual(routing.classifyTask('Calcular complexidade do algoritmo'), 'reasoning');
    assert.strictEqual(routing.classifyTask('Debug memory leak in cache'), 'reasoning');
    assert.strictEqual(routing.classifyTask('Provar teorema matemático'), 'reasoning');
    assert.strictEqual(routing.classifyTask('Analisar dados de performance'), 'analysis');
  });

  it('should classify basic arithmetic as reasoning', () => {
    assert.strictEqual(routing.classifyTask('quanto é 2 mais 2'), 'reasoning');
    assert.strictEqual(routing.classifyTask('somar 5 e 3'), 'reasoning');
    assert.strictEqual(routing.classifyTask('2 + 2'), 'reasoning');
    assert.strictEqual(routing.classifyTask('quanto é 15 dividido por 3'), 'reasoning');
    assert.strictEqual(routing.classifyTask('calcular 10 vezes 5'), 'reasoning');
    assert.strictEqual(routing.classifyTask('subtrair 8 de 20'), 'reasoning');
    assert.strictEqual(routing.classifyTask('qual é 7 multiplicado por 6'), 'reasoning');
  });

  it('should classify code tasks', () => {
    assert.strictEqual(routing.classifyTask('Refatorar função de login'), 'code');
    assert.strictEqual(routing.classifyTask('Implementar endpoint REST'), 'code');
    assert.strictEqual(routing.classifyTask('Criar componente React'), 'code');
    assert.strictEqual(routing.classifyTask('Write unit tests'), 'code');
  });

  it('should classify creative tasks', () => {
    assert.strictEqual(routing.classifyTask('Criar texto criativo sobre IA'), 'creative');
    assert.strictEqual(routing.classifyTask('Design UI para dashboard'), 'creative');
    assert.strictEqual(routing.classifyTask('Brainstorm de ideias'), 'creative');
    assert.strictEqual(routing.classifyTask('Write blog post'), 'creative');
  });

  it('should classify simple tasks', () => {
    assert.strictEqual(routing.classifyTask('Formatar JSON'), 'simple');
    assert.strictEqual(routing.classifyTask('Search for files'), 'simple');
    assert.strictEqual(routing.classifyTask('Converter CSV para JSON'), 'simple');
    assert.strictEqual(routing.classifyTask('Listar usuarios'), 'simple');
  });

  it('should classify analysis tasks', () => {
    assert.strictEqual(routing.classifyTask('Analisar logs do servidor'), 'analysis');
    assert.strictEqual(routing.classifyTask('Review documentation'), 'analysis');
    assert.strictEqual(routing.classifyTask('Auditar segurança'), 'analysis');
    assert.strictEqual(routing.classifyTask('Generate report from data'), 'analysis');
  });

  it('should default to "code" for unknown tasks', () => {
    assert.strictEqual(routing.classifyTask('xyzzy unknown task'), 'code');
    assert.strictEqual(routing.classifyTask('fazer algo qualquer'), 'code');
  });
});

describe('routing.js — selectModel()', () => {
  it('should return a routing decision with model and category', () => {
    const result = routing.selectModel('Refatorar função de autenticação');
    assert.ok(result.model, 'Should select a model');
    assert.ok(result.category, 'Should determine a category');
    assert.ok(result.score >= 0 && result.score <= 1, 'Score should be 0-1');
    assert.ok(Array.isArray(result.candidates), 'Should have candidates array');
    assert.ok(result.candidates.length > 0, 'Should have at least one candidate');
    assert.ok(result.reasoning, 'Should provide reasoning');
  });

  it('should classify code task correctly', () => {
    const result = routing.selectModel('Implementar novo endpoint de pagamento');
    assert.strictEqual(result.category, 'code');
  });

  it('should classify reasoning task correctly', () => {
    const result = routing.selectModel('Calcular complexidade de algoritmo de ordenação');
    assert.strictEqual(result.category, 'reasoning');
  });

  it('should classify creative task correctly', () => {
    const result = routing.selectModel('Criar design para landing page');
    assert.strictEqual(result.category, 'creative');
  });

  it('should classify simple task correctly', () => {
    const result = routing.selectModel('Formatar arquivo JSON');
    assert.strictEqual(result.category, 'simple');
  });

  it('should classify analysis task correctly', () => {
    const result = routing.selectModel('Analisar métricas de performance do sistema');
    assert.strictEqual(result.category, 'analysis');
  });

  it('should rank candidates by score descending', () => {
    const result = routing.selectModel('Refatorar código');
    for (let i = 1; i < result.candidates.length; i++) {
      assert.ok(result.candidates[i - 1].score >= result.candidates[i].score,
        `Candidates should be sorted: ${result.candidates[i-1].score} >= ${result.candidates[i].score}`);
    }
  });

  it('should respect excludeModels option', () => {
    const result = routing.selectModel('Refatorar código', { excludeModels: ['gemini-3-flash-preview'] });
    const excluded = result.candidates.find(c => c.name === 'gemini-3-flash-preview');
    assert.strictEqual(excluded, undefined, 'Excluded model should not appear');
  });
});

describe('routing.js — getCategoryDefinitions()', () => {
  it('should return 5 categories', () => {
    const defs = routing.getCategoryDefinitions();
    assert.strictEqual(defs.length, 5);
  });

  it('each category should have slug, description, defaultModel, keywords', () => {
    const defs = routing.getCategoryDefinitions();
    defs.forEach(cat => {
      assert.ok(cat.slug, 'Should have slug');
      assert.ok(cat.description, 'Should have description');
      assert.ok(cat.defaultModel, 'Should have defaultModel');
      assert.ok(Array.isArray(cat.keywords), 'Should have keywords array');
      assert.ok(cat.keywords.length > 0, 'Should have at least one keyword');
    });
  });
});

describe('routing.js — getModelCatalog()', () => {
  it('should return all known models', () => {
    const catalog = routing.getModelCatalog();
    assert.ok(catalog.length >= 10, 'Should have at least 10 models');
  });

  it('each model should have name, context, reasoning, costPer1kTokens, speedTier', () => {
    const catalog = routing.getModelCatalog();
    catalog.forEach(m => {
      assert.ok(m.name, 'Should have name');
      assert.ok(m.context > 0, 'Should have context > 0');
      assert.strictEqual(typeof m.reasoning, 'boolean', 'Should have reasoning boolean');
      assert.ok(m.costPer1kTokens > 0, 'Should have costPer1kTokens > 0');
      assert.ok(['fast', 'medium', 'slow'].includes(m.speedTier), 'Should have valid speedTier');
    });
  });

  it('should include contextLabel for display', () => {
    const catalog = routing.getModelCatalog();
    catalog.forEach(m => {
      assert.ok(m.contextLabel, 'Should have contextLabel');
    });
  });
});
