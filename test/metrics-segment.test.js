/**
 * Tests for segmented cost center (G6)
 */
const { describe, it, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Isola o arquivo de métricas para não sujar o history.json real
const realMetricsFile = path.join(__dirname, '..', 'metrics', 'history.json');
const backupFile = path.join(__dirname, '..', 'metrics', 'history.backup.json');
const metrics = require('../lib/metrics');

describe('metrics.js — segmented cost center (G6)', () => {
  beforeEach(() => {
    // backup do real
    if (fs.existsSync(realMetricsFile)) fs.copyFileSync(realMetricsFile, backupFile);
    metrics.save({ tasks: [], models: {}, categories: {}, features: {}, users: {}, lastUpdated: null, version: '1.0.0' });
  });
  after(() => {
    // restaura
    if (fs.existsSync(backupFile)) fs.copyFileSync(backupFile, realMetricsFile);
    else if (fs.existsSync(realMetricsFile)) fs.unlinkSync(realMetricsFile);
  });

  it('should record feature aggregates', () => {
    metrics.record({ model: 'm1', category: 'code', precision: 0.9, cost: 0.01, latencyMs: 100, passed: true, feature: 'login' });
    const f = metrics.getFeatureSummary('login');
    assert.ok(f, 'feature aggregate should exist');
    assert.strictEqual(f.count, 1);
    assert.strictEqual(f.cost[0], 0.01);
  });

  it('should record user aggregates', () => {
    metrics.record({ model: 'm1', category: 'code', precision: 0.9, cost: 0.01, latencyMs: 100, passed: true, user: 'joao' });
    const u = metrics.getUserSummary('joao');
    assert.ok(u, 'user aggregate should exist');
    assert.strictEqual(u.count, 1);
  });

  it('should not break when feature/user are absent (retrocompatível)', () => {
    metrics.record({ model: 'm1', category: 'code', precision: 0.9, cost: 0.01, latencyMs: 100, passed: true });
    const allFeatures = metrics.getFeatureSummary();
    const allUsers = metrics.getUserSummary();
    assert.deepStrictEqual(allFeatures, {});
    assert.deepStrictEqual(allUsers, {});
  });

  it('should accumulate multiple records per feature', () => {
    metrics.record({ model: 'm1', category: 'code', cost: 0.01, precision: 1, latencyMs: 50, passed: true, feature: 'login' });
    metrics.record({ model: 'm2', category: 'code', cost: 0.02, precision: 0.8, latencyMs: 60, passed: false, feature: 'login' });
    const f = metrics.getFeatureSummary('login');
    assert.strictEqual(f.count, 2);
    assert.strictEqual(f.passed, 1);
  });
});
