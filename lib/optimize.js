/**
 * HEC Optimize Module
 * Self-improvement based on historical metrics.
 * Adjusts routing weights and thresholds automatically.
 */

const metrics = require('./metrics');
const routing = require('./routing');

/**
 * Calculate performance score for a model in a category.
 * Returns 0-1 score based on precision, cost efficiency, and speed.
 */
function scoreModelInCategory(model, category) {
  const tasks = metrics.getAllTasks().filter(t => t.model === model && t.category === category);
  if (tasks.length < 3) return null; // Not enough data

  const avgPrecision = tasks.reduce((s, t) => s + (t.precision || 0), 0) / tasks.length;
  const avgCost = tasks.reduce((s, t) => s + (t.cost || 0), 0) / tasks.length;
  const avgLatency = tasks.reduce((s, t) => s + (t.latencyMs || 0), 0) / tasks.length;

  // Score: higher precision, lower cost, lower latency
  const precisionScore = avgPrecision;
  const costScore = 1 - Math.min(avgCost / 0.05, 1);
  const latencyScore = 1 - Math.min(avgLatency / 30000, 1);

  return {
    model,
    category,
    precision: avgPrecision,
    avgCost,
    avgLatency,
    score: precisionScore * 0.5 + costScore * 0.25 + latencyScore * 0.25,
    tasks: tasks.length
  };
}

/**
 * Generate routing recommendations based on historical data.
 */
function getRecommendations() {
  const allTasks = metrics.getAllTasks();
  if (allTasks.length < 5) {
    return { ready: false, message: 'Poucos dados ainda. Execute pelo menos 5 tarefas.', recommendations: [] };
  }

  // Get unique category-model combinations
  const combinations = new Set();
  allTasks.forEach(t => {
    if (t.model && t.category) combinations.add(`${t.category}::${t.model}`);
  });

  const scores = [];
  for (const combo of combinations) {
    const [category, model] = combo.split('::');
    const result = scoreModelInCategory(model, category);
    if (result) scores.push(result);
  }

  // Group by category and find best model
  const byCategory = {};
  for (const s of scores) {
    if (!byCategory[s.category]) byCategory[s.category] = [];
    byCategory[s.category].push(s);
  }

  const recommendations = [];
  for (const [cat, models] of Object.entries(byCategory)) {
    models.sort((a, b) => b.score - a.score);
    const best = models[0];
    const catDef = routing.CATEGORIES[cat];
    recommendations.push({
      category: cat,
      description: catDef ? catDef.description : '',
      recommendedModel: best.model,
      score: best.score,
      precision: best.precision,
      avgCost: best.avgCost,
      avgLatency: best.avgLatency,
      tasksAnalyzed: best.tasks,
      vsDefault: catDef ? {
        defaultModel: catDef.defaultModel,
        improvement: best.score - (catDef.weight.precision * 0.8 + catDef.weight.cost * 0.5 + catDef.weight.latency * 0.5)
      } : null
    });
  }

  return { ready: true, recommendations: recommendations.sort((a, b) => b.score - a.score) };
}

/**
 * Generate a full optimization report.
 */
function generateReport() {
  const summary = metrics.getSummary();
  const recs = getRecommendations();
  const models = metrics.getModelSummary();
  const categories = metrics.getCategorySummary();

  const modelStats = Object.entries(models).map(([name, data]) => ({
    name,
    avgPrecision: data.precision.reduce((s, v) => s + v, 0) / data.precision.length,
    totalCost: data.cost.reduce((s, v) => s + v, 0),
    avgLatency: data.latency.reduce((s, v) => s + v, 0) / data.latency.length,
    count: data.count,
    passRate: data.passed / data.count
  })).sort((a, b) => b.avgPrecision - a.avgPrecision);

  return {
    generatedAt: new Date().toISOString(),
    summary,
    modelStats,
    recommendations: recs,
    projectedROI: calculateProjectedROI(summary, modelStats)
  };
}

function calculateProjectedROI(summary, modelStats) {
  if (summary.totalTasks < 3) return null;
  const bestModel = modelStats[0];
  const worstModel = modelStats[modelStats.length - 1];
  return {
    currentPassRate: (summary.passRate * 100).toFixed(1) + '%',
    bestModel: bestModel ? `${bestModel.name} (${(bestModel.avgPrecision * 100).toFixed(1)}%)` : 'N/A',
    estimatedSavings: bestModel && worstModel ?
      `$${((worstModel.totalCost / worstModel.count - bestModel.totalCost / bestModel.count) * summary.totalTasks).toFixed(4)}` :
      'N/A',
    suggestion: bestModel ? `Usar ${bestModel.name} para maximizar precisao` : 'Acumule mais dados'
  };
}

module.exports = { getRecommendations, generateReport, scoreModelInCategory };
