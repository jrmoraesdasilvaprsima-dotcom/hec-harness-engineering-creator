/**
 * Tests for complexity routing (spec: complexity-routing)
 * classifyComplexity() → { level: 'low'|'high', score, signals }
 */
const { describe, it } = require('node:test');
const assert = require('node:assert');

const complexity = require('../lib/complexity');

describe('complexity.js — classifyComplexity()', () => {
  it('should classify trivial boilerplate as LOW', () => {
    const r = complexity.classifyComplexity('criar uma função que soma dois números');
    assert.strictEqual(r.level, 'low');
    assert.strictEqual(typeof r.score, 'number');
  });

  it('should classify simple formatting as LOW', () => {
    const r = complexity.classifyComplexity('formatar uma lista de nomes em maiúsculas');
    assert.strictEqual(r.level, 'low');
  });

  it('should classify hello-world example as LOW', () => {
    const r = complexity.classifyComplexity('um exemplo de hello world em python');
    assert.strictEqual(r.level, 'low');
  });

  it('should classify architecture refactor as HIGH', () => {
    const r = complexity.classifyComplexity('refatorar a arquitetura de microsserviços para concorrência e consistência transacional');
    assert.strictEqual(r.level, 'high');
  });

  it('should classify distributed system as HIGH', () => {
    const r = complexity.classifyComplexity('implementar sistema distribuído com fila de mensagens e replicação de banco');
    assert.strictEqual(r.level, 'high');
  });

  it('should classify concurrency bug debugging as HIGH', () => {
    const r = complexity.classifyComplexity('debugar race condition e memory leak em produção');
    assert.strictEqual(r.level, 'high');
  });

  it('should classify legacy migration as HIGH', () => {
    const r = complexity.classifyComplexity('migrar monólito legado para microsserviços com autenticação OAuth');
    assert.strictEqual(r.level, 'high');
  });

  it('should classify a single small script as LOW', () => {
    const r = complexity.classifyComplexity('escrever um script de backup');
    assert.strictEqual(r.level, 'low');
  });

  it('should classify algorithm optimization as HIGH', () => {
    const r = complexity.classifyComplexity('otimizar a performance do algoritmo de ordenação');
    assert.strictEqual(r.level, 'high');
  });

  it('should return a full signals object', () => {
    const r = complexity.classifyComplexity('refatorar arquitetura complexa');
    assert.ok(r.signals, 'signals present');
    assert.strictEqual(typeof r.signals.highHits, 'number');
    assert.strictEqual(typeof r.signals.lowHits, 'number');
    assert.strictEqual(typeof r.signals.sizeScore, 'number');
  });

  it('should handle empty/undefined description safely', () => {
    const r = complexity.classifyComplexity('');
    assert.ok(['low', 'high'].includes(r.level));
    assert.strictEqual(typeof r.score, 'number');
  });

  it('should default to LOW when no signal (cheap/safe)', () => {
    const r = complexity.classifyComplexity('xyz abc qwerty');
    assert.strictEqual(r.level, 'low');
  });
});
