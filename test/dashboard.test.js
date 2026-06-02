/**
 * Tests for lib/dashboard.js
 * Tests HTML generation with various data states.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const DASHBOARD_FILE = path.join(__dirname, '..', 'dashboard', 'index.html');

// Backup original data
const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');
const metrics = require('../lib/metrics');
const dashboard = require('../lib/dashboard');

describe('dashboard.js', () => {
  before(() => {
    // Ensure clean state
    metrics.save({ tasks: [], models: {}, categories: {}, lastUpdated: new Date().toISOString(), version: '1.0.0' });
  });

  it('generate() should create HTML file with empty data', () => {
    const filePath = dashboard.generate();
    assert.strictEqual(filePath, DASHBOARD_FILE);
    assert.ok(fs.existsSync(filePath), 'Dashboard file should exist');

    const html = fs.readFileSync(filePath, 'utf-8');
    assert.ok(html.includes('<!DOCTYPE html>'), 'Should be valid HTML');
    assert.ok(html.includes('Harness Engineering Creator'), 'Should have title');
    assert.ok(html.includes('Precisao Media'), 'Should have precision label');
    assert.ok(html.includes('Custo Total'), 'Should have cost label');
    assert.ok(html.includes('Latencia Media'), 'Should have latency label');
    assert.ok(html.includes('Total de Tasks'), 'Should have tasks label');
    assert.ok(html.includes('ROI Score'), 'Should have ROI label');
  });

  it('generate() should show empty state when no data', () => {
    const html = fs.readFileSync(DASHBOARD_FILE, 'utf-8');
    assert.ok(html.includes('Nenhum dado ainda'), 'Should show empty state');
    assert.ok(html.includes('Nenhum modelo com dados ainda'), 'Should show empty model state');
    assert.ok(html.includes('Nenhuma execucao registrada'), 'Should show empty history');
  });

  it('generate() should show real data when metrics exist', () => {
    // Seed some test data
    metrics.record({
      taskDescription: 'Test task 1',
      category: 'code',
      model: 'test-model-1',
      precision: 0.95,
      cost: 0.005,
      latencyMs: 1500,
      passed: true
    });
    metrics.record({
      taskDescription: 'Test task 2',
      category: 'reasoning',
      model: 'test-model-2',
      precision: 0.85,
      cost: 0.01,
      latencyMs: 3000,
      passed: false
    });

    dashboard.generate();
    const html = fs.readFileSync(DASHBOARD_FILE, 'utf-8');

    assert.ok(html.includes('90.0%'), 'Should show average precision');
    assert.ok(html.includes('$0.0150'), 'Should show total cost');
    assert.ok(html.includes('test-model-1'), 'Should show model name');
    assert.ok(html.includes('test-model-2'), 'Should show model name');
    assert.ok(html.includes('Test task 1'), 'Should show task description');
    assert.ok(html.includes('Test task 2'), 'Should show task description');
  });

  it('generate() should produce valid HTML structure', () => {
    const html = fs.readFileSync(DASHBOARD_FILE, 'utf-8');
    assert.ok(html.includes('</html>'), 'Should close HTML tag');
    assert.ok(html.includes('</head>'), 'Should close head');
    assert.ok(html.includes('</body>'), 'Should close body');
    assert.ok(html.includes('<table>'), 'Should have table elements');
    assert.ok(html.includes('<style>'), 'Should have style block');
    assert.ok(html.includes('</footer>'), 'Should have footer');
  });

  it('generate() should include version info in footer', () => {
    const html = fs.readFileSync(DASHBOARD_FILE, 'utf-8');
    assert.ok(html.includes('v1.0.0'), 'Should show version');
    assert.ok(html.includes('metrics/history.json'), 'Should mention data source');
  });
});
