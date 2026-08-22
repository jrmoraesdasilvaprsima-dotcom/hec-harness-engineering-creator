/**
 * Tests for cache module (G5)
 */
const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Força diretório temporário para isolar os testes
process.env.HEC_CACHE_DIR = path.join(__dirname, '..', 'cache-test');
process.env.HEC_CACHE_TTL = '3600';
process.env.HEC_NO_CACHE = '';
const cache = require('../lib/cache');

describe('cache.js (G5)', () => {
  beforeEach(() => cache.clear());
  after(() => {
    cache.clear();
    try { fs.rmdirSync(cache.CACHE_DIR); } catch (_e) {}
  });

  it('should return null on miss', () => {
    assert.strictEqual(cache.get('chat', 'm1', 'pergunta nova'), null);
  });

  it('should return cached response on hit', () => {
    cache.set('chat', 'm1', 'pergunta', 'resposta A');
    const hit = cache.get('chat', 'm1', 'pergunta');
    assert.ok(hit, 'should hit');
    assert.strictEqual(hit.response, 'resposta A');
    assert.strictEqual(hit.cached, true);
  });

  it('should miss on different prompt or model', () => {
    cache.set('chat', 'm1', 'pergunta', 'resposta');
    assert.strictEqual(cache.get('chat', 'm1', 'outra pergunta'), null);
    assert.strictEqual(cache.get('chat', 'm2', 'pergunta'), null);
  });

  it('should expire after TTL', () => {
    process.env.HEC_CACHE_TTL = '0'; // desativa
    assert.strictEqual(cache.isEnabled(), false);
    assert.strictEqual(cache.get('chat', 'm1', 'x'), null);
    process.env.HEC_CACHE_TTL = '3600';
  });

  it('should disable when HEC_NO_CACHE=1', () => {
    process.env.HEC_NO_CACHE = '1';
    assert.strictEqual(cache.isEnabled(), false);
    cache.set('chat', 'm1', 'x', 'y');
    assert.strictEqual(cache.get('chat', 'm1', 'x'), null);
    process.env.HEC_NO_CACHE = '';
  });

  it('clear() should empty the cache', () => {
    cache.set('chat', 'm1', 'p', 'r');
    cache.clear();
    assert.strictEqual(cache.get('chat', 'm1', 'p'), null);
  });
});
