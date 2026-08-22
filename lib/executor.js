/**
 * HEC Executor Config Module
 * Centraliza o endpoint do executor de modelos (ProxyPal / 9router / custom).
 *
 * Configurável via variáveis de ambiente, sem tocar no código:
 *   HEC_EXECUTOR_URL      — base URL do executor (ex: http://127.0.0.1:8317/v1)
 *                          ou http://localhost:20128/v1 (9router)
 *   HEC_EXECUTOR_API_KEY  — chave de autenticação (Bearer) opcional.
 *
 * Padrão (sem env): http://127.0.0.1:8317/v1 (ProxyPal).
 */

const DEFAULT_URL = 'http://127.0.0.1:8317/v1';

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

function getExecutorApiKey() {
  return process.env.HEC_EXECUTOR_API_KEY || '';
}

/**
 * Decompõe a URL do executor em { hostname, port, path } para requisições http nativas.
 */
function parseExecutorUrl() {
  const raw = (process.env.HEC_EXECUTOR_URL || DEFAULT_URL).replace(/\/+$/, '');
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

module.exports = { getExecutorUrl, getExecutorApiKey, parseExecutorUrl, DEFAULT_URL };
