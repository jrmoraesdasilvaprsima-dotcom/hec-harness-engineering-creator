/**
 * HEC Metrics Module
 * Manages task history, model aggregates, and ROI calculations.
 */

const fs = require('fs');
const path = require('path');

const METRICS_FILE = path.join(__dirname, '..', 'metrics', 'history.json');
const VERSION = '1.0.0';

function load() {
  try {
    return JSON.parse(fs.readFileSync(METRICS_FILE, 'utf-8'));
  } catch {
    return { tasks: [], models: {}, categories: {}, features: {}, users: {}, lastUpdated: new Date().toISOString(), version: VERSION };
  }
}

function save(data) {
  data.lastUpdated = new Date().toISOString();
  data.version = VERSION;
  fs.writeFileSync(METRICS_FILE, JSON.stringify(data, null, 2));
}

// Agrega uma métrica (cost/precision/latency) num bucket nomeado (models/categories/features/users).
function addAggregate(container, key, task) {
  if (!container[key]) {
    container[key] = { precision: [], cost: [], latency: [], count: 0, passed: 0 };
  }
  const agg = container[key];
  agg.precision.push(task.precision || 0);
  agg.cost.push(task.cost || 0);
  agg.latency.push(task.latencyMs || 0);
  agg.count++;
  if (task.passed) agg.passed++;
}

function record(task) {
  const data = load();
  task.timestamp = task.timestamp || new Date().toISOString();
  task.taskId = task.taskId || `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  data.tasks.push(task);

  addAggregate(data.models, task.model || 'unknown', task);
  addAggregate(data.categories, task.category || 'other', task);

  // G6: centro de custos segmentado (user/feature opcionais)
  if (task.feature) addAggregate(data.features, task.feature, task);
  if (task.user) addAggregate(data.users, task.user, task);

  save(data);
  return task.taskId;
}

function getModelSummary(modelName) {
  const data = load();
  if (!modelName) return data.models;
  return data.models[modelName] || null;
}

function getCategorySummary(category) {
  const data = load();
  if (!category) return data.categories;
  return data.categories[category] || null;
}

// G6: sumário segmentado por feature e por user
function getFeatureSummary(feature) {
  const data = load();
  if (!feature) return data.features || {};
  return data.features?.[feature] || null;
}

function getUserSummary(user) {
  const data = load();
  if (!user) return data.users || {};
  return data.users?.[user] || null;
}

function getSummary() {
  const data = load();
  const tasks = data.tasks;
  if (tasks.length === 0) {
    return { totalTasks: 0, avgPrecision: 0, totalCost: 0, avgLatency: 0, passRate: 0 };
  }
  const avgPrecision = tasks.reduce((s, t) => s + (t.precision || 0), 0) / tasks.length;
  const totalCost = tasks.reduce((s, t) => s + (t.cost || 0), 0);
  const avgLatency = tasks.reduce((s, t) => s + (t.latencyMs || 0), 0) / tasks.length;
  const passed = tasks.filter(t => t.passed).length;
  return {
    totalTasks: tasks.length,
    avgPrecision,
    totalCost,
    avgLatency,
    passRate: passed / tasks.length
  };
}

function getRecentTasks(limit = 20) {
  const data = load();
  return data.tasks.slice(-limit).reverse();
}

function getAllTasks() {
  return load().tasks;
}

module.exports = { load, save, record, getModelSummary, getCategorySummary, getFeatureSummary, getUserSummary, getSummary, getRecentTasks, getAllTasks };
