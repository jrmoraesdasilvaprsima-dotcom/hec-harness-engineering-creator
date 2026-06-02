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
    return { tasks: [], models: {}, categories: {}, lastUpdated: new Date().toISOString(), version: VERSION };
  }
}

function save(data) {
  data.lastUpdated = new Date().toISOString();
  data.version = VERSION;
  fs.writeFileSync(METRICS_FILE, JSON.stringify(data, null, 2));
}

function record(task) {
  const data = load();
  task.timestamp = task.timestamp || new Date().toISOString();
  task.taskId = task.taskId || `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  data.tasks.push(task);

  // Update model aggregates
  const model = task.model || 'unknown';
  if (!data.models[model]) {
    data.models[model] = { precision: [], cost: [], latency: [], count: 0, passed: 0 };
  }
  const m = data.models[model];
  m.precision.push(task.precision || 0);
  m.cost.push(task.cost || 0);
  m.latency.push(task.latencyMs || 0);
  m.count++;
  if (task.passed) m.passed++;

  // Update category aggregates
  const cat = task.category || 'other';
  if (!data.categories[cat]) {
    data.categories[cat] = { precision: [], cost: [], latency: [], count: 0, passed: 0 };
  }
  const c = data.categories[cat];
  c.precision.push(task.precision || 0);
  c.cost.push(task.cost || 0);
  c.latency.push(task.latencyMs || 0);
  c.count++;
  if (task.passed) c.passed++;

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

module.exports = { load, save, record, getModelSummary, getCategorySummary, getSummary, getRecentTasks, getAllTasks };
