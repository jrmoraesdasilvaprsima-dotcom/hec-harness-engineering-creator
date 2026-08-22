/**
 * HEC Cache Module (G5)
 * Cache em disco chaveado por hash exato de (modalidade + modelo + prompt).
 * Evita rechamar o modelo para respostas idênticas dentro do TTL.
 *
 * Configuração:
 *   HEC_CACHE_TTL   — TTL em segundos (default 3600 = 1h). 0 desativa.
 *   HEC_CACHE_DIR   — diretório do cache (default <hec>/cache).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CACHE_DIR = process.env.HEC_CACHE_DIR || path.join(__dirname, '..', 'cache');
const DEFAULT_TTL_MS = 3600 * 1000; // 1h

function getTTL() {
  const env = parseInt(process.env.HEC_CACHE_TTL || '', 10);
  if (Number.isNaN(env)) return DEFAULT_TTL_MS;
  return env * 1000; // env em segundos → ms
}

function hashKey(parts) {
  const str = JSON.stringify(parts);
  return crypto.createHash('sha256').update(str).digest('hex');
}

function cacheFilePath(key) {
  return path.join(CACHE_DIR, `${key}.json`);
}

function isEnabled() {
  return getTTL() > 0 && process.env.HEC_NO_CACHE !== '1';
}

function get(modality, model, prompt) {
  if (!isEnabled()) return null;
  const key = hashKey([modality, model, prompt]);
  const file = cacheFilePath(key);
  try {
    if (!fs.existsSync(file)) return null;
    const entry = JSON.parse(fs.readFileSync(file, 'utf-8'));
    const age = Date.now() - entry.timestamp;
    if (age > getTTL()) {
      fs.unlinkSync(file); // expirado
      return null;
    }
    return { ...entry, key, cached: true, ageMs: age };
  } catch (_e) {
    return null;
  }
}

function set(modality, model, prompt, response) {
  if (!isEnabled()) return null;
  const key = hashKey([modality, model, prompt]);
  const file = cacheFilePath(key);
  try {
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({
      key,
      modality,
      model,
      prompt,
      response,
      timestamp: Date.now()
    }, null, 2));
    return key;
  } catch (_e) {
    return null;
  }
}

function clear() {
  try {
    if (fs.existsSync(CACHE_DIR)) {
      for (const f of fs.readdirSync(CACHE_DIR)) {
        if (f.endsWith('.json')) fs.unlinkSync(path.join(CACHE_DIR, f));
      }
    }
    return true;
  } catch (_e) {
    return false;
  }
}

module.exports = { get, set, clear, isEnabled, getTTL, hashKey, CACHE_DIR };
