/**
 * Tests for semantic routing (G4) + confidence (classifyTaskWithConfidence)
 */
const { describe, it } = require('node:test');
const assert = require('node:assert');

const routing = require('../lib/routing');
const semantic = require('../lib/semantic');

describe('routing.js — classifyTaskWithConfidence() (G4)', () => {
  it('should return high confidence for clear tasks', () => {
    const r = routing.classifyTaskWithConfidence('calcular a derivada e a integral de f(x)');
    assert.strictEqual(r.category, 'reasoning');
    assert.strictEqual(r.confidence, 1);
    assert.ok(r.topScore >= 2);
  });

  it('should return low confidence (0) when no keyword matches', () => {
    const r = routing.classifyTaskWithConfidence('xyz abc qwerty blabla');
    assert.strictEqual(r.confidence, 0);
  });

  it('classifyTask() should still return the same category', () => {
    assert.strictEqual(routing.classifyTask('calcular derivada'), 'reasoning');
    assert.strictEqual(routing.classifyTask('implementar api rest'), 'code');
  });
});

describe('semantic.js (G4)', () => {
  it('isEnabled() should be false by default', () => {
    delete process.env.HEC_SEMANTIC_ROUTING;
    assert.strictEqual(semantic.isEnabled(), false);
  });

  it('isEnabled() should be true when HEC_SEMANTIC_ROUTING=1', () => {
    process.env.HEC_SEMANTIC_ROUTING = '1';
    assert.strictEqual(semantic.isEnabled(), true);
    delete process.env.HEC_SEMANTIC_ROUTING;
  });

  it('should return null when disabled', async () => {
    delete process.env.HEC_SEMANTIC_ROUTING;
    const r = await semantic.classifySemantic('teste');
    assert.strictEqual(r, null);
  });

  it('CATEGORIES_LIST should match the 5 routing categories', () => {
    assert.deepStrictEqual(semantic.CATEGORIES_LIST, ['reasoning', 'code', 'creative', 'simple', 'analysis']);
  });
});
