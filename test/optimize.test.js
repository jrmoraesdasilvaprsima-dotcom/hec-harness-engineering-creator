/**
 * Tests for lib/optimize.js
 * Tests recommendations, report generation, and ROI calculations.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');
const metrics = require('../lib/metrics');
const optimize = require('../lib/optimize');

describe('optimize.js — with no data', () => {
  before(() => {
    metrics.save({ tasks: [], models: {}, categories: {}, lastUpdated: new Date().toISOString(), version: '1.0.0' });
  });

  it('getRecommendations() should return not ready with message', () => {
    const result = optimize.getRecommendations();
    assert.strictEqual(result.ready, false);
    assert.ok(result.message);
    assert.strictEqual(Array.isArray(result.recommendations), true);
    assert.strictEqual(result.recommendations.length, 0);
  });

  it('generateReport() should return empty report', () => {
    const report = optimize.generateReport();
    assert.ok(report.generatedAt);
    assert.strictEqual(report.summary.totalTasks, 0);
  });
});

describe('optimize.js — with sufficient data', () => {
  before(() => {
    // Seed enough data for recommendations (5+ tasks needed for "ready")
    const tasks = [
      { model: 'model-a', category: 'code', precision: 0.95, cost: 0.003, latencyMs: 2000, passed: true },
      { model: 'model-a', category: 'code', precision: 0.92, cost: 0.004, latencyMs: 2500, passed: true },
      { model: 'model-a', category: 'code', precision: 0.90, cost: 0.003, latencyMs: 2200, passed: true },
      { model: 'model-b', category: 'code', precision: 0.80, cost: 0.001, latencyMs: 800, passed: true },
      { model: 'model-b', category: 'code', precision: 0.75, cost: 0.001, latencyMs: 900, passed: true },
      { model: 'model-a', category: 'reasoning', precision: 0.98, cost: 0.015, latencyMs: 10000, passed: true },
      { model: 'model-a', category: 'reasoning', precision: 0.96, cost: 0.012, latencyMs: 8000, passed: true },
      { model: 'model-a', category: 'reasoning', precision: 0.97, cost: 0.014, latencyMs: 9000, passed: true },
    ];

    metrics.save({ tasks: [], models: {}, categories: {}, lastUpdated: new Date().toISOString(), version: '1.0.0' });
    tasks.forEach(t => metrics.record(t));
  });

  it('getRecommendations() should be ready with 5+ tasks', () => {
    const result = optimize.getRecommendations();
    assert.strictEqual(result.ready, true);
    assert.ok(result.recommendations.length > 0, 'Should have recommendations');
  });

  it('recommendations should have required fields', () => {
    const result = optimize.getRecommendations();
    result.recommendations.forEach(r => {
      assert.ok(r.category, 'Should have category');
      assert.ok(r.recommendedModel, 'Should have recommendedModel');
      assert.ok(typeof r.score === 'number', 'Should have numeric score');
      assert.ok(typeof r.precision === 'number', 'Should have precision');
      assert.ok(r.tasksAnalyzed >= 3, 'Should have at least 3 tasks analyzed');
    });
  });

  it('recommendations should prefer higher precision models', () => {
    const result = optimize.getRecommendations();
    const codeRec = result.recommendations.find(r => r.category === 'code');
    if (codeRec) {
      // model-a has higher precision (avg ~0.92) than model-b (~0.775)
      assert.strictEqual(codeRec.recommendedModel, 'model-a');
    }
  });

  it('generateReport() should produce full report', () => {
    const report = optimize.generateReport();
    assert.ok(report.generatedAt);
    assert.strictEqual(report.summary.totalTasks, 8);
    assert.ok(report.modelStats.length >= 2, 'Should have at least 2 model stats');
    assert.ok(Array.isArray(report.modelStats), 'modelStats should be array');
    assert.ok(report.recommendations.ready, 'Recommendations should be ready');
    assert.ok(report.projectedROI, 'Should have ROI projection');
  });

  it('modelStats should be sorted by precision descending', () => {
    const report = optimize.generateReport();
    for (let i = 1; i < report.modelStats.length; i++) {
      assert.ok(report.modelStats[i - 1].avgPrecision >= report.modelStats[i].avgPrecision,
        `Stats should be sorted by precision: ${report.modelStats[i-1].avgPrecision} >= ${report.modelStats[i].avgPrecision}`);
    }
  });

  it('ROI projection should include meaningful values', () => {
    const report = optimize.generateReport();
    assert.ok(report.projectedROI.currentPassRate);
    assert.ok(report.projectedROI.bestModel);
    assert.ok(report.projectedROI.suggestion);
  });
});
