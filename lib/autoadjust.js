/**
 * HEC Auto-Adjust Module
 * Analyzes historical metrics and automatically optimizes routing weights
 * per category based on observed precision/cost/latency variability.
 *
 * Core insight: if models vary WIDELY in a metric (high coefficient of variation),
 * that metric deserves MORE weight because model selection matters more there.
 * If all models perform similarly (low CV), that metric deserves LESS weight.
 */

const metrics = require('./metrics');
const routing = require('./routing');

const MIN_TASKS_PER_CATEGORY = 3;

/**
 * Calculate coefficient of variation (CV = std / mean).
 * Higher CV = more variability = weight should increase.
 */
function coefficientOfVariation(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance) / mean;
}

/**
 * Analyze historical data and recommend new weights per category.
 * Returns { category: { precision, cost, latency }, reasoning, confidence }
 */
function analyzeWeights() {
  const allTasks = metrics.getAllTasks();
  const categories = {};

  // Group tasks by category
  for (const task of allTasks) {
    const cat = task.category || 'other';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(task);
  }

  const recommendations = [];
  const weightsChanged = {};
  let hasChanges = false;

  for (const [cat, tasks] of Object.entries(categories)) {
    if (tasks.length < MIN_TASKS_PER_CATEGORY) {
      recommendations.push({
        category: cat,
        tasksAnalyzed: tasks.length,
        ready: false,
        message: `Apenas ${tasks.length} tarefa(s) — mínimo ${MIN_TASKS_PER_CATEGORY} para ajuste`
      });
      continue;
    }

    // Group tasks by model within this category
    const modelGroups = {};
    for (const task of tasks) {
      const model = task.model || 'unknown';
      if (!modelGroups[model]) modelGroups[model] = [];
      modelGroups[model].push(task);
    }

    // Calculate per-model aggregates
    const modelStats = {};
    for (const [model, modelTasks] of Object.entries(modelGroups)) {
      const precisions = modelTasks.map(t => t.precision || 0);
      const costs = modelTasks.map(t => t.cost || 0);
      const latencies = modelTasks.map(t => t.latencyMs || 0);

      modelStats[model] = {
        count: modelTasks.length,
        avgPrecision: precisions.reduce((s, v) => s + v, 0) / precisions.length,
        avgCost: costs.reduce((s, v) => s + v, 0) / costs.length,
        avgLatency: latencies.reduce((s, v) => s + v, 0) / latencies.length
      };
    }

    const modelNames = Object.keys(modelStats);
    if (modelNames.length < 2) {
      recommendations.push({
        category: cat,
        tasksAnalyzed: tasks.length,
        modelsUsed: modelNames.length,
        ready: false,
        message: `Apenas ${modelNames.length} modelo(s) usado(s) nesta categoria — mínimo 2 para comparar variabilidade`
      });
      continue;
    }

    // Build arrays of per-model averages to calculate cross-model CV
    const precisionByModel = modelNames.map(m => modelStats[m].avgPrecision);
    const costByModel = modelNames.map(m => modelStats[m].avgCost);
    const latencyByModel = modelNames.map(m => modelStats[m].avgLatency);

    const cvPrecision = coefficientOfVariation(precisionByModel);
    const cvCost = coefficientOfVariation(costByModel);
    const cvLatency = coefficientOfVariation(latencyByModel);

    // Raw CV sum for normalization
    const cvSum = cvPrecision + cvCost + cvLatency || 1;

    // New weights: proportional to CV, then clamped and renormalized
    // Clamping is done AFTER normalization to ensure final values are in range
    const CLAMP_MIN = 0.05;
    const CLAMP_MAX = 0.85;

    function clampAndRenormalize(p, c, l) {
      const total = p + c + l;
      if (total === 0) return { precision: 0.334, cost: 0.333, latency: 0.333 };

      // Proportional allocation normalized to sum=1
      const raw = [p / total, c / total, l / total];
      const labels = ['precision', 'cost', 'latency'];

      // Round 2 values, compute 3rd from remainder to guarantee exact sum
      const round2 = Math.round(raw[0] * 1000) / 1000;
      const round3 = Math.round(raw[1] * 1000) / 1000;
      const round1 = Math.round((1 - round2 - round3) * 1000) / 1000;
      let values = [round1, round2, round3];

      // Clamp all to [CLAMP_MIN, CLAMP_MAX]
      values = values.map(v => Math.max(CLAMP_MIN, Math.min(CLAMP_MAX, v)));

      // After clamping, sum may not be 1 → redistribute the difference into the largest value
      const clampedSum = values.reduce((s, v) => s + v, 0);
      const diff = Math.round((1 - clampedSum) * 1000) / 1000;
      if (Math.abs(diff) > 0) {
        const maxIdx = values.indexOf(Math.max(...values));
        values[maxIdx] = Math.round((values[maxIdx] + diff) * 1000) / 1000;
      }

      return { precision: values[0], cost: values[1], latency: values[2] };
    }

    const newWeight = clampAndRenormalize(
      cvPrecision / cvSum,
      cvCost / cvSum,
      cvLatency / cvSum
    );

    // Compare with current/default weights
    const currentWeight = routing.CATEGORIES[cat]?.weight || { precision: 0.33, cost: 0.33, latency: 0.33 };
    const defaultWeight = routing.DEFAULT_CATEGORIES[cat]?.weight || { precision: 0.33, cost: 0.33, latency: 0.33 };

    const changed = (
      newWeight.precision !== currentWeight.precision ||
      newWeight.cost !== currentWeight.cost ||
      newWeight.latency !== currentWeight.latency
    );

    if (changed) hasChanges = true;

    weightsChanged[cat] = newWeight;

    // Build reasoning
    const parts = [];
    if (cvPrecision > 0.2) parts.push(`precisao varia muito entre modelos (CV=${cvPrecision.toFixed(2)})`);
    else if (cvPrecision < 0.05) parts.push(`precisao consistente entre modelos (CV=${cvPrecision.toFixed(2)})`);
    if (cvCost > 0.2) parts.push(`custo varia muito (CV=${cvCost.toFixed(2)})`);
    if (cvLatency > 0.2) parts.push(`latencias variam muito (CV=${cvLatency.toFixed(2)})`);
    if (parts.length === 0) parts.push('variabilidade baixa em todas as metricas');

    recommendations.push({
      category: cat,
      tasksAnalyzed: tasks.length,
      modelsUsed: modelNames.length,
      ready: true,
      currentWeight,
      defaultWeight,
      recommendedWeight: newWeight,
      cv: { precision: Math.round(cvPrecision * 1000) / 1000, cost: Math.round(cvCost * 1000) / 1000, latency: Math.round(cvLatency * 1000) / 1000 },
      reasoning: parts.join('; '),
      changed
    });
  }

  return {
    ready: hasChanges || recommendations.some(r => r.ready),
    totalTasksAnalyzed: allTasks.length,
    recommendations,
    weightsChanged: Object.keys(weightsChanged).length > 0 ? weightsChanged : null,
    hasChanges
  };
}

/**
 * Apply recommended weights to the external config file.
 * Only applies weights that actually changed from current values.
 */
function applyWeights(weightsMap) {
  const currentExternal = routing.loadExternalWeights() || {};
  const applied = {};

  for (const [cat, weight] of Object.entries(weightsMap)) {
    const existingExternal = currentExternal[cat];
    const defaults = routing.DEFAULT_CATEGORIES[cat]?.weight;

    // Compare against what's currently saved externally (not in-memory CATEGORIES,
    // which may have been loaded before this session's overrides)
    const savedWeight = existingExternal || defaults;

    // Only save if different from what's persisted
    if (savedWeight && (
      weight.precision !== savedWeight.precision ||
      weight.cost !== savedWeight.cost ||
      weight.latency !== savedWeight.latency
    )) {
      currentExternal[cat] = weight;
      applied[cat] = weight;
    }
  }

  if (Object.keys(applied).length > 0) {
    routing.saveExternalWeights(currentExternal);
  }

  return {
    applied,
    savedTo: routing.CONFIG_FILE,
    count: Object.keys(applied).length
  };
}

/**
 * Get a summary report of the current adjustment state.
 */
function getStatus() {
  const externalWeights = routing.loadExternalWeights() || {};
  const overrides = [];

  for (const [slug, def] of Object.entries(routing.DEFAULT_CATEGORIES)) {
    const external = externalWeights[slug];
    if (external) {
      const changed = [];
      if (external.precision !== def.weight.precision) changed.push('precision');
      if (external.cost !== def.weight.cost) changed.push('cost');
      if (external.latency !== def.weight.latency) changed.push('latency');
      overrides.push({ category: slug, weight: external, changed });
    }
  }

  return {
    totalOverrides: overrides.length,
    overrides,
    configFile: routing.CONFIG_FILE
  };
}

module.exports = { analyzeWeights, applyWeights, getStatus, coefficientOfVariation, MIN_TASKS_PER_CATEGORY };
