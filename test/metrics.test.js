/**
 * Tests for lib/metrics.js
 * Uses Node:test built-in runner (zero dependencies).
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Backup original metrics file
const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');
let originalData = null;

const metrics = require('../lib/metrics');

describe('metrics.js', () => {
  before(() => {
    // Backup original data
    if (fs.existsSync(METRICS_FILE)) {
      originalData = fs.readFileSync(METRICS_FILE, 'utf-8');
    }
  });

  after(() => {
    // Restore original data
    if (originalData !== null) {
      fs.writeFileSync(METRICS_FILE, originalData);
    }
  });

  it('load() should return default structure when file is empty', () => {
    // Force empty state by saving empty structure
    metrics.save({ tasks: [], models: {}, categories: {}, lastUpdated: new Date().toISOString(), version: '1.0.0' });
    const data = metrics.load();
    assert.strictEqual(Array.isArray(data.tasks), true);
    assert.strictEqual(data.tasks.length, 0);
    assert.strictEqual(typeof data.models, 'object');
    assert.strictEqual(typeof data.categories, 'object');
    assert.strictEqual(data.version, '1.0.0');
  });

  it('record() should persist a task and update aggregates', () => {
    const task = {
      taskDescription: 'Test task',
      category: 'code',
      model: 'test-model',
      precision: 0.95,
      cost: 0.005,
      latencyMs: 1500,
      tokensIn: 100,
      tokensOut: 50,
      passed: true
    };

    const taskId = metrics.record(task);
    assert.ok(taskId, 'Should return a task ID');
    assert.ok(taskId.startsWith('task_'), 'Task ID should start with task_');

    // Verify it was saved
    const data = metrics.load();
    assert.strictEqual(data.tasks.length, 1);
    assert.strictEqual(data.tasks[0].taskDescription, 'Test task');
    assert.strictEqual(data.tasks[0].precision, 0.95);
  });

  it('record() should update model aggregates', () => {
    const modelSummary = metrics.getModelSummary('test-model');
    assert.ok(modelSummary);
    assert.strictEqual(modelSummary.count, 1);
    assert.strictEqual(modelSummary.precision[0], 0.95);
    assert.strictEqual(modelSummary.passed, 1);
  });

  it('record() should update category aggregates', () => {
    const catSummary = metrics.getCategorySummary('code');
    assert.ok(catSummary);
    assert.strictEqual(catSummary.count, 1);
    assert.strictEqual(catSummary.passed, 1);
  });

  it('getSummary() should return correct aggregates', () => {
    const summary = metrics.getSummary();
    assert.strictEqual(summary.totalTasks, 1);
    assert.strictEqual(summary.avgPrecision, 0.95);
    assert.strictEqual(summary.totalCost, 0.005);
    assert.strictEqual(summary.passRate, 1);
  });

  it('record() multiple tasks should accumulate correctly', () => {
    metrics.record({
      taskDescription: 'Failed task',
      category: 'code',
      model: 'test-model',
      precision: 0.5,
      cost: 0.01,
      latencyMs: 3000,
      passed: false
    });

    metrics.record({
      taskDescription: 'Simple task',
      category: 'simple',
      model: 'fast-model',
      precision: 1.0,
      cost: 0.001,
      latencyMs: 500,
      passed: true
    });

    const data = metrics.load();
    assert.strictEqual(data.tasks.length, 3);

    const summary = metrics.getSummary();
    assert.strictEqual(summary.totalTasks, 3);
    assert.strictEqual(summary.avgPrecision, (0.95 + 0.5 + 1.0) / 3);
    assert.strictEqual(summary.passRate, 2 / 3);

    // Model aggregates
    const testModel = metrics.getModelSummary('test-model');
    assert.strictEqual(testModel.count, 2);
    assert.strictEqual(testModel.passed, 1);
    assert.strictEqual(testModel.precision.length, 2);

    const fastModel = metrics.getModelSummary('fast-model');
    assert.strictEqual(fastModel.count, 1);
    assert.strictEqual(fastModel.passed, 1);
  });

  it('getRecentTasks() should return tasks in reverse order', () => {
    const recent = metrics.getRecentTasks(10);
    assert.strictEqual(recent.length, 3);
    assert.strictEqual(recent[0].taskDescription, 'Simple task');
    assert.strictEqual(recent[2].taskDescription, 'Test task');
  });

  it('getModelSummary() without name returns all models', () => {
    const allModels = metrics.getModelSummary();
    assert.ok(allModels['test-model']);
    assert.ok(allModels['fast-model']);
  });

  it('getAllTasks() returns full array', () => {
    const allTasks = metrics.getAllTasks();
    assert.strictEqual(allTasks.length, 3);
  });

  it('should handle load() with corrupted file gracefully', () => {
    // Write invalid JSON
    fs.writeFileSync(METRICS_FILE, 'invalid json{');
    const data = metrics.load();
    assert.strictEqual(Array.isArray(data.tasks), true);
    assert.strictEqual(data.tasks.length, 0);
  });
});
