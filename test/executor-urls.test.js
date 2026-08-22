/**
 * Tests for executor.js gateway fallback (G8)
 */
const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert');

// Limpa env que possa interferir
const executor = require('../lib/executor');

describe('executor.js — getExecutorUrls() (G8)', () => {
  const orig = {
    URL: process.env.HEC_EXECUTOR_URL,
    URLS: process.env.HEC_EXECUTOR_URLS
  };
  after(() => {
    if (orig.URL === undefined) delete process.env.HEC_EXECUTOR_URL; else process.env.HEC_EXECUTOR_URL = orig.URL;
    if (orig.URLS === undefined) delete process.env.HEC_EXECUTOR_URLS; else process.env.HEC_EXECUTOR_URLS = orig.URLS;
  });

  it('should return single URL when HEC_EXECUTOR_URLS is unset', () => {
    delete process.env.HEC_EXECUTOR_URLS;
    process.env.HEC_EXECUTOR_URL = 'http://localhost:20128/v1';
    const urls = executor.getExecutorUrls();
    assert.strictEqual(urls.length, 1);
    assert.strictEqual(urls[0], 'http://localhost:20128/v1');
  });

  it('should parse JSON array of URLs', () => {
    process.env.HEC_EXECUTOR_URLS = '["http://localhost:20128/v1","http://127.0.0.1:8317/v1"]';
    const urls = executor.getExecutorUrls();
    assert.strictEqual(urls.length, 2);
    assert.strictEqual(urls[0], 'http://localhost:20128/v1');
    assert.strictEqual(urls[1], 'http://127.0.0.1:8317/v1');
  });

  it('should parse comma-separated URLs', () => {
    process.env.HEC_EXECUTOR_URLS = 'http://localhost:20128/v1, http://127.0.0.1:8317';
    const urls = executor.getExecutorUrls();
    assert.strictEqual(urls.length, 2);
    assert.strictEqual(urls[1], 'http://127.0.0.1:8317/v1', 'should normalize missing /v1');
  });

  it('should normalize URLs without protocol and /v1', () => {
    process.env.HEC_EXECUTOR_URLS = 'localhost:20128';
    const urls = executor.getExecutorUrls();
    assert.strictEqual(urls[0], 'http://localhost:20128/v1');
  });

  it('parseExecutorUrl(url) should accept an explicit URL argument', () => {
    const t = executor.parseExecutorUrl('https://example.com:443/v1');
    assert.strictEqual(t.protocol, 'https');
    assert.strictEqual(t.hostname, 'example.com');
    assert.strictEqual(t.path, '/v1');
  });
});
