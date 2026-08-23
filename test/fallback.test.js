/**
 * Tests for fallback chain (G1)
 * Tests lib/routing.js getFallbackChain.
 */
const { describe, it } = require('node:test');
const assert = require('node:assert');

const routing = require('../lib/routing');

describe('routing.js — getFallbackChain() (G1 fallback automático)', () => {
  it('should return a deduplicated ordered chain', () => {
    const { chain, category } = routing.getFallbackChain('calcular a derivada de f(x)=x^2');
    assert.strictEqual(category, 'reasoning');
    assert.ok(Array.isArray(chain));
    assert.ok(chain.length >= 2, 'chain should have at least 2 candidates');
    // sem duplicatas
    assert.strictEqual(new Set(chain).size, chain.length, 'chain must be deduplicated');
    // top-1 do selectModel é o primeiro
    const selected = routing.selectModel('calcular a derivada de f(x)=x^2');
    assert.strictEqual(chain[0], selected.model);
  });

  it('should put forced --model at the top', () => {
    const { chain } = routing.getFallbackChain('calcular a derivada', { model: 'meu-modelo-custom' });
    assert.strictEqual(chain[0], 'meu-modelo-custom');
    assert.strictEqual(new Set(chain).size, chain.length, 'still deduplicated');
  });

  it('should include the category fallbackModel at the end', () => {
    const { chain } = routing.getFallbackChain('calcular a derivada de f(x)=x^2');
    const catDef = routing.CATEGORIES.reasoning;
    assert.ok(chain.includes(catDef.fallbackModel), 'chain should include category fallbackModel');
  });

  it('should return the complexity combo first in combo mode', () => {
    const { chain, category } = routing.getFallbackChain('calcular a derivada', { useCombos: true });
    assert.strictEqual(category, 'reasoning');
    assert.strictEqual(chain[0], 'reasoning-low', 'combo (complexity low) must be first');
    assert.strictEqual(new Set(chain).size, chain.length, 'deduplicated');
  });
});
