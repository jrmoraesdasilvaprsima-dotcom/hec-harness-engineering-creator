/**
 * HEC Models Module
 * Detects available models, benchmarks them, and manages model catalog.
 */

const http = require('http');
const https = require('https');
const executor = require('./executor');

const PROXYPAL_URL = executor.getExecutorUrl();
const PROXYPAL_MODELS_URL = `${PROXYPAL_URL}/models`;

/**
 * Detect available models from ProxyPal endpoint.
 * Returns array of model objects or empty array if unavailable.
 */
function detectAvailableModels() {
  return new Promise((resolve) => {
    const req = http.get(PROXYPAL_MODELS_URL, { timeout: 15000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          const models = (parsed.data || parsed.models || parsed || [])
            .map(m => typeof m === 'string' ? { id: m } : m)
            .filter(m => m.id);
          resolve(models);
        } catch {
          resolve([]);
        }
      });
    });
    req.on('error', () => resolve([]));
    req.on('timeout', () => { req.destroy(); resolve([]); });
  });
}

/**
 * Run a simple benchmark on a model.
 * Returns { model, latencyMs, success } or null.
 */
function benchmarkModel(modelId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    const payload = JSON.stringify({
      model: modelId,
      messages: [
        { role: 'system', content: 'Responda apenas com a palavra "ok".' },
        { role: 'user', content: 'Digite ok.' }
      ],
      max_tokens: 10
    });

    const start = Date.now();
    const target = executor.parseExecutorUrl();
    const client = target.protocol === 'https' ? https : http;
    const authHeader = executor.getExecutorApiKey() ? { 'Authorization': 'Bearer ' + executor.getExecutorApiKey() } : {};
    const options = {
      hostname: target.hostname,
      port: target.port,
      path: target.path + '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: timeoutMs
    };

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const latencyMs = Date.now() - start;
        try {
          const parsed = JSON.parse(data);
          const success = !!parsed.choices && parsed.choices.length > 0;
          resolve({
            model: modelId,
            latencyMs,
            success,
            tokensIn: parsed.usage?.prompt_tokens || 0,
            tokensOut: parsed.usage?.completion_tokens || 0,
            error: null
          });
        } catch {
          resolve({ model: modelId, latencyMs, success: false, tokensIn: 0, tokensOut: 0, error: 'Parse error' });
        }
      });
    });

    req.on('error', (err) => resolve({ model: modelId, latencyMs: Date.now() - start, success: false, tokensIn: 0, tokensOut: 0, error: err.message }));
    req.on('timeout', () => { req.destroy(); resolve({ model: modelId, latencyMs: Date.now() - start, success: false, tokensIn: 0, tokensOut: 0, error: 'Timeout' }); });
    req.write(payload);
    req.end();
  });
}

/**
 * Benchmark all available models.
 */
async function benchmarkAllModels(concurrency = 3) {
  const models = await detectAvailableModels();
  if (models.length === 0) return [];

  const results = [];
  const batches = [];
  for (let i = 0; i < models.length; i += concurrency) {
    batches.push(models.slice(i, i + concurrency));
  }

  for (const batch of batches) {
    const batchResults = await Promise.all(
      batch.map(m => benchmarkModel(m.id).catch(e => ({ model: m.id, latencyMs: 0, success: false, error: e.message })))
    );
    results.push(...batchResults);
  }

  return results;
}

module.exports = { detectAvailableModels, benchmarkModel, benchmarkAllModels };
