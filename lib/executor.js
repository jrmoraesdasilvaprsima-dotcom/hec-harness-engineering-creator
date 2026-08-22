/**
 * HEC Executor Config Module
 * Centraliza o endpoint do executor de modelos (ProxyPal / 9router / custom).
 *
 * Configurável via variáveis de ambiente OU via arquivo `.env` na raiz do HEC,
 * sem tocar no código. Prioridade: env do shell > `.env` > padrão.
 *
 *   HEC_EXECUTOR_URL      — base URL do executor (ex: http://127.0.0.1:8317/v1)
 *                          ou http://127.0.0.1:20128/v1 (9router)
 *   HEC_EXECUTOR_URLS     — lista de URLs (JSON array ou separado por vírgula)
 *                          para fallback de gateway em cascata (G8).
 *                          Ex.: '["http://localhost:20128/v1","http://127.0.0.1:8317/v1"]'
 *   HEC_EXECUTOR_API_KEY  — chave de autenticação (Bearer) opcional.
 *   HEC_USE_COMBOS        — "1" delega a seleção ao gateway (combo por categoria).
 *
 * Padrão (sem env/.env): http://127.0.0.1:8317/v1 (ProxyPal).
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_URL = 'http://127.0.0.1:8317/v1';
const ENV_FILE = path.join(__dirname, '..', '.env');

// ─── Carrega .env da raiz do HEC (parser mínimo, sem dependência externa) ──────
// Só preenche variáveis que AINDA não estão no ambiente (env do shell vence).
(function loadDotEnv() {
  try {
    if (!fs.existsSync(ENV_FILE)) return;
    const lines = fs.readFileSync(ENV_FILE, 'utf-8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      // remove aspas simples/duplas ao redor do valor
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (_e) {
    // falha silenciosa: segue com env do shell / padrão
  }
})();

function getExecutorUrl() {
  let url = process.env.HEC_EXECUTOR_URL || DEFAULT_URL;
  // Garante que termina com /v1 (sem barra final)
  url = url.replace(/\/+$/, '');
  if (!url.endsWith('/v1')) {
    // se não termina em /v1, assume que a base é o host e anexa /v1
    url = url + '/v1';
  }
  return url;
}

// G8: lista de executors para fallback de gateway em cascata.
// Lê HEC_EXECUTOR_URLS (JSON array ou separado por vírgula); senão usa [getExecutorUrl()].
function getExecutorUrls() {
  const raw = process.env.HEC_EXECUTOR_URLS;
  if (raw) {
    let list = [];
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try { list = JSON.parse(trimmed); } catch (_e) { list = []; }
    } else {
      list = raw.split(',').map(s => s.trim()).filter(Boolean);
    }
    // normaliza cada URL (garante /v1)
    list = list.map(u => {
      let url = u.replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(url)) url = 'http://' + url;
      if (!url.endsWith('/v1')) url = url + '/v1';
      return url;
    });
    if (list.length > 0) return list;
  }
  return [getExecutorUrl()];
}

function getExecutorApiKey() {
  return process.env.HEC_EXECUTOR_API_KEY || '';
}

/**
 * Decompõe uma URL em { protocol, hostname, port, path } para requisições http nativas.
 * @param {string} [rawUrl] — URL a decompor (default: HEC_EXECUTOR_URL ou DEFAULT_URL).
 */
function parseExecutorUrl(rawUrl) {
  const raw = (rawUrl || process.env.HEC_EXECUTOR_URL || DEFAULT_URL).replace(/\/+$/, '');
  let url = raw;
  // normaliza para URL.parse: garante protocolo
  if (!/^https?:\/\//i.test(url)) url = 'http://' + url;

  const u = new URL(url);
  const protocol = u.protocol === 'https:' ? 'https' : 'http';
  return {
    protocol,
    hostname: u.hostname,
    port: u.port ? parseInt(u.port, 10) : (protocol === 'https' ? 443 : 80),
    path: u.pathname.replace(/\/+$/, '') || ''
  };
}

module.exports = { getExecutorUrl, getExecutorUrls, getExecutorApiKey, parseExecutorUrl, DEFAULT_URL, ENV_FILE };
