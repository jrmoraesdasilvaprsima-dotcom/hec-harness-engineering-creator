/**
 * Tests for lib/autoadjust.js
 * Tests CV calculation, weight analysis, and weight application.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const autoadjust = require('../lib/autoadjust');
const metrics = require('../lib/metrics');
const routing = require('../lib/routing');

const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');
const CONFIG_DIR = path.join(__dirname, '..', 'config');
const CONFIG_FILE = routing.CONFIG_FILE;

// Backup state
let originalMetrics = null;
let originalConfig = null;

describe('autoadjust.js — coefficientOfVariation()', () => {
  it('should return 0 for empty array', () => {
    assert.strictEqual(autoadjust.coefficientOfVariation([]), 0);
  });

  it('should return 0 for single value', () => {
    assert.strictEqual(autoadjust.coefficientOfVariation([5]), 0);
  });

  it('should return 0 for identical values', () => {
    assert.strictEqual(autoadjust.coefficientOfVariation([10, 10, 10]), 0);
  });

  it('should return positive value for varying data', () => {
    const cv = autoadjust.coefficientOfVariation([10, 20, 30]);
    // mean=20, variance=((10-20)^2+(20-20)^2+(30-20)^2)/2 = (100+0+100)/2 = 100, std=10, cv=10/20=0.5
    assert.strictEqual(cv, 0.5);
  });

  it('should return 0 when mean is 0', () => {
    const cv = autoadjust.coefficientOfVariation([0, 0, 0]);
    assert.strictEqual(cv, 0);
  });
});

describe('autoadjust.js — analyzeWeights()', () => {
  before(() => {
    // Backup current state
    if (fs.existsSync(METRICS_FILE)) {
      originalMetrics = fs.readFileSync(METRICS_FILE, 'utf-8');
    }
    if (fs.existsSync(CONFIG_FILE)) {
      originalConfig = fs.readFileSync(CONFIG_FILE, 'utf-8');
    }

    // Seed metrics data with tasks across categories using different models
    const now = Date.now();
    const seedTasks = [];

    // reasoning category: 8 tasks, 3 models with varying performance
    const reasoningTasks = [
      { precision: 0.95, cost: 0.02, latencyMs: 5000, model: 'gemini-claude-opus-4-5-thinking' },
      { precision: 0.93, cost: 0.018, latencyMs: 4500, model: 'gemini-claude-opus-4-5-thinking' },
      { precision: 0.7, cost: 0.003, latencyMs: 800, model: 'gemini-claude-sonnet-4-5' },
      { precision: 0.65, cost: 0.0028, latencyMs: 750, model: 'gemini-claude-sonnet-4-5' },
      { precision: 0.85, cost: 0.006, latencyMs: 2000, model: 'gpt-5.2' },
      { precision: 0.82, cost: 0.0055, latencyMs: 2200, model: 'gpt-5.2' },
      { precision: 0.88, cost: 0.008, latencyMs: 3000, model: 'gemini-claude-sonnet-4-5-thinking' },
      { precision: 0.9, cost: 0.007, latencyMs: 2800, model: 'gemini-claude-sonnet-4-5-thinking' }
    ];

    // code category: 6 tasks, 2 models — similar precision, different cost/latency
    const codeTasks = [
      { precision: 0.88, cost: 0.003, latencyMs: 900, model: 'gemini-claude-sonnet-4-5' },
      { precision: 0.85, cost: 0.0028, latencyMs: 850, model: 'gemini-claude-sonnet-4-5' },
      { precision: 0.86, cost: 0.0032, latencyMs: 950, model: 'gemini-claude-sonnet-4-5' },
      { precision: 0.71, cost: 0.0005, latencyMs: 200, model: 'qwen3-coder-flash' },
      { precision: 0.68, cost: 0.00045, latencyMs: 180, model: 'qwen3-coder-flash' },
      { precision: 0.73, cost: 0.00055, latencyMs: 220, model: 'qwen3-coder-flash' }
    ];

    // creative category: 4 tasks, 2 models
    const creativeTasks = [
      { precision: 0.75, cost: 0.00015, latencyMs: 300, model: 'gemini-2.5-flash' },
      { precision: 0.72, cost: 0.00014, latencyMs: 280, model: 'gemini-2.5-flash' },
      { precision: 0.88, cost: 0.00125, latencyMs: 1500, model: 'gemini-2.5-pro' },
      { precision: 0.85, cost: 0.0012, latencyMs: 1400, model: 'gemini-2.5-pro' }
    ];

    // simple category: 3 tasks, 2 models
    const simpleTasks = [
      { precision: 0.95, cost: 0.0001, latencyMs: 150, model: 'qwen3-coder-flash' },
      { precision: 0.92, cost: 0.0005, latencyMs: 400, model: 'gpt-5-mini' },
      { precision: 0.94, cost: 0.00015, latencyMs: 160, model: 'qwen3-coder-flash' }
    ];

    // analysis category: only 2 tasks — below MIN_TASKS_PER_CATEGORY
    const analysisTasks = [
      { precision: 0.8, cost: 0.001, latencyMs: 1000, model: 'gemini-2.5-pro' },
      { precision: 0.78, cost: 0.0009, latencyMs: 950, model: 'gemini-2.5-pro' }
    ];

    let taskIndex = 0;
    for (const t of reasoningTasks) {
      seedTasks.push({ ...t, taskDescription: `Reasoning task ${++taskIndex}`, category: 'reasoning', passed: true, routingScore: 0.8 });
    }
    for (const t of codeTasks) {
      seedTasks.push({ ...t, taskDescription: `Code task ${++taskIndex}`, category: 'code', passed: true, routingScore: 0.8 });
    }
    for (const t of creativeTasks) {
      seedTasks.push({ ...t, taskDescription: `Creative task ${++taskIndex}`, category: 'creative', passed: true, routingScore: 0.8 });
    }
    for (const t of simpleTasks) {
      seedTasks.push({ ...t, taskDescription: `Simple task ${++taskIndex}`, category: 'simple', passed: true, routingScore: 0.8 });
    }
    for (const t of analysisTasks) {
      seedTasks.push({ ...t, taskDescription: `Analysis task ${++taskIndex}`, category: 'analysis', passed: true, routingScore: 0.8 });
    }

    // Save seeded data
    metrics.save({
      tasks: seedTasks,
      models: {},
      categories: {},
      lastUpdated: new Date().toISOString(),
      version: '1.0.0'
    });

    // Remove any existing config file to start clean
    if (fs.existsSync(CONFIG_FILE)) {
      fs.unlinkSync(CONFIG_FILE);
    }
  });

  after(() => {
    // Restore metrics
    if (originalMetrics !== null) {
      fs.writeFileSync(METRICS_FILE, originalMetrics);
    } else {
      if (fs.existsSync(METRICS_FILE)) {
        fs.unlinkSync(METRICS_FILE);
      }
    }
    // Restore config
    if (originalConfig !== null) {
      if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.writeFileSync(CONFIG_FILE, originalConfig);
    } else if (fs.existsSync(CONFIG_FILE)) {
      fs.unlinkSync(CONFIG_FILE);
    }
  });

  it('should return analysis object with expected structure', () => {
    const result = autoadjust.analyzeWeights();
    assert.ok(result);
    assert.strictEqual(typeof result.ready, 'boolean');
    assert.strictEqual(typeof result.totalTasksAnalyzed, 'number');
    assert.ok(Array.isArray(result.recommendations));
  });

  it('should have analyzed at least some tasks', () => {
    const result = autoadjust.analyzeWeights();
    assert.ok(result.totalTasksAnalyzed > 0, 'should have analyzed tasks');
  });

  it('should mark reasoning as ready (8 tasks, 4 models)', () => {
    const result = autoadjust.analyzeWeights();
    const reasoning = result.recommendations.find(r => r.category === 'reasoning');
    assert.ok(reasoning, 'reasoning should have recommendations');
    assert.strictEqual(reasoning.ready, true);
    assert.strictEqual(reasoning.tasksAnalyzed, 8);
    assert.strictEqual(reasoning.modelsUsed, 4);
  });

  it('should mark code as ready (6 tasks, 2 models)', () => {
    const result = autoadjust.analyzeWeights();
    const code = result.recommendations.find(r => r.category === 'code');
    assert.ok(code, 'code should have recommendations');
    assert.strictEqual(code.ready, true);
    assert.strictEqual(code.tasksAnalyzed, 6);
    assert.strictEqual(code.modelsUsed, 2);
  });

  it('should mark creative as ready (4 tasks, 2 models)', () => {
    const result = autoadjust.analyzeWeights();
    const creative = result.recommendations.find(r => r.category === 'creative');
    assert.ok(creative, 'creative should have recommendations');
    assert.strictEqual(creative.ready, true);
    assert.strictEqual(creative.tasksAnalyzed, 4);
    assert.strictEqual(creative.modelsUsed, 2);
  });

  it('should mark simple as ready (3 tasks, 2 models)', () => {
    const result = autoadjust.analyzeWeights();
    const simple = result.recommendations.find(r => r.category === 'simple');
    assert.ok(simple, 'simple should have recommendations');
    assert.strictEqual(simple.ready, true);
    assert.strictEqual(simple.tasksAnalyzed, 3);
    assert.strictEqual(simple.modelsUsed, 2);
  });

  it('should mark analysis as NOT ready (only 2 tasks, below MIN=3)', () => {
    const result = autoadjust.analyzeWeights();
    const analysis = result.recommendations.find(r => r.category === 'analysis');
    assert.ok(analysis, 'analysis should have recommendations');
    assert.strictEqual(analysis.ready, false);
  });

  it('should recommend weights that sum to 1 for ready categories', () => {
    const result = autoadjust.analyzeWeights();
    for (const r of result.recommendations) {
      if (r.ready) {
        const sum = r.recommendedWeight.precision + r.recommendedWeight.cost + r.recommendedWeight.latency;
        // Allow 0.001 tolerance for floating-point rounding
        assert.ok(Math.abs(sum - 1) < 0.001, `weights for ${r.category} should sum ≈1, got ${sum}`);
      }
    }
  });

  it('should have all weights within [0.05, 0.85] range', () => {
    const result = autoadjust.analyzeWeights();
    for (const r of result.recommendations) {
      if (r.ready) {
        const w = r.recommendedWeight;
        assert.ok(w.precision >= 0.05 && w.precision <= 0.85, `precision ${w.precision} out of range`);
        assert.ok(w.cost >= 0.05 && w.cost <= 0.85, `cost ${w.cost} out of range`);
        assert.ok(w.latency >= 0.05 && w.latency <= 0.85, `latency ${w.latency} out of range`);
      }
    }
  });

  it('should include CV values for ready categories', () => {
    const result = autoadjust.analyzeWeights();
    for (const r of result.recommendations) {
      if (r.ready) {
        assert.ok(r.cv, 'should have cv object');
        assert.strictEqual(typeof r.cv.precision, 'number');
        assert.strictEqual(typeof r.cv.cost, 'number');
        assert.strictEqual(typeof r.cv.latency, 'number');
      }
    }
  });

  it('should include reasoning text for ready categories', () => {
    const result = autoadjust.analyzeWeights();
    for (const r of result.recommendations) {
      if (r.ready) {
        assert.ok(r.reasoning, 'should have reasoning text');
        assert.ok(r.reasoning.length > 0);
      }
    }
  });
});

describe('autoadjust.js — applyWeights() and getStatus()', () => {
  before(() => {
    // Backup config
    if (fs.existsSync(CONFIG_FILE)) {
      originalConfig = fs.readFileSync(CONFIG_FILE, 'utf-8');
    }
    // Remove existing config for clean test
    if (fs.existsSync(CONFIG_FILE)) fs.unlinkSync(CONFIG_FILE);
  });

  after(() => {
    // Restore config
    if (originalConfig !== null) {
      if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.writeFileSync(CONFIG_FILE, originalConfig);
    } else if (fs.existsSync(CONFIG_FILE)) {
      fs.unlinkSync(CONFIG_FILE);
    }
    // Restore metrics from the previous test suite's after hook
  });

  it('getStatus should show 0 overrides initially', () => {
    const status = autoadjust.getStatus();
    assert.strictEqual(status.totalOverrides, 0, 'no overrides initially');
    assert.ok(status.configFile.endsWith('routing-weights.json'));
  });

  it('applyWeights should save weights to config file', () => {
    const testWeights = {
      reasoning: { precision: 0.7, cost: 0.1, latency: 0.2 },
      code: { precision: 0.3, cost: 0.4, latency: 0.3 }
    };

    const result = autoadjust.applyWeights(testWeights);
    assert.strictEqual(result.count, 2, 'should apply 2 weights');
    assert.ok(result.applied.reasoning, 'reasoning should be applied');
    assert.ok(result.applied.code, 'code should be applied');
    assert.ok(result.savedTo.endsWith('routing-weights.json'));

    // Verify file exists and has correct content
    assert.ok(fs.existsSync(CONFIG_FILE));
    const saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
    assert.deepStrictEqual(saved.reasoning, { precision: 0.7, cost: 0.1, latency: 0.2 });
  });

  it('getStatus should show 2 overrides after apply', () => {
    const status = autoadjust.getStatus();
    assert.strictEqual(status.totalOverrides, 2);
    assert.ok(status.overrides.find(o => o.category === 'reasoning'));
    assert.ok(status.overrides.find(o => o.category === 'code'));
  });

  it('should not apply weights identical to current', () => {
    const testWeights = {
      reasoning: { precision: 0.7, cost: 0.1, latency: 0.2 }  // same as before
    };
    const result = autoadjust.applyWeights(testWeights);
    assert.strictEqual(result.count, 0, 'no new changes');
  });

  it('should only apply weights that differ from current', () => {
    const testWeights = {
      reasoning: { precision: 0.7, cost: 0.1, latency: 0.2 },  // same — skip
      simple: { precision: 0.5, cost: 0.3, latency: 0.2 }      // new — apply
    };
    const result = autoadjust.applyWeights(testWeights);
    assert.strictEqual(result.count, 1, 'only simple should be new');
    assert.ok(!result.applied.reasoning, 'reasoning unchanged — skipped');
    assert.ok(result.applied.simple, 'simple should be applied');
  });

  it('routing module should use the overridden weights from config', () => {
    // Force re-require routing to pick up config changes
    // (Node caches modules, but the weights are loaded at require time)
    delete require.cache[require.resolve('../lib/routing')];
    const routing2 = require('../lib/routing');

    // reasoning weight should be the overridden one
    assert.deepStrictEqual(routing2.CATEGORIES.reasoning.weight, { precision: 0.7, cost: 0.1, latency: 0.2 });
    assert.deepStrictEqual(routing2.CATEGORIES.code.weight, { precision: 0.3, cost: 0.4, latency: 0.3 });
    assert.deepStrictEqual(routing2.CATEGORIES.simple.weight, { precision: 0.5, cost: 0.3, latency: 0.2 });

    // Unchanged categories should still have defaults
    assert.deepStrictEqual(routing2.CATEGORIES.creative.weight, { precision: 0.2, cost: 0.3, latency: 0.5 });
    assert.deepStrictEqual(routing2.CATEGORIES.analysis.weight, { precision: 0.3, cost: 0.2, latency: 0.5 });
  });

  it('routing should still classify correctly with overridden weights', () => {
    delete require.cache[require.resolve('../lib/routing')];
    const routing2 = require('../lib/routing');

    assert.strictEqual(routing2.classifyTask('Refatorar funcao de login'), 'code');
    assert.strictEqual(routing2.classifyTask('Calcular complexidade'), 'reasoning');
    assert.strictEqual(routing2.classifyTask('Design UI'), 'creative');
  });
});
