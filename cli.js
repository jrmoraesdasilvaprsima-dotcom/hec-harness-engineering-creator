#!/usr/bin/env node
/**
 * HEC CLI — Harness Engineering Creator v1.0.0
 * Meta-harness for creating other harnesses with auto-configuration,
 * model routing, and precision/cost/latency/ROI metrics.
 */

const path = require('path');
const { execSync, spawn } = require('child_process');

const metrics = require('./lib/metrics');
const routing = require('./lib/routing');
const models = require('./lib/models');
const modality = require('./lib/modality');
const cache = require('./lib/cache');
const alerts = require('./lib/alerts');
const dashboard = require('./lib/dashboard');
const optimize = require('./lib/optimize');
const autoadjust = require('./lib/autoadjust');
const VERSION = '1.0.0';

// ---------------------------------------------------------------------------
// HELP
// ---------------------------------------------------------------------------
function printHelp() {
  console.log(`
╔══════════════════════════════════════════════╗
║   HEC — Harness Engineering Creator v${VERSION}   ║
╚══════════════════════════════════════════════╝

USO:
  hec <comando> [opcoes]

COMANDOS PRINCIPAIS:
  init                  Inicializa HEC no diretorio atual
  dashboard             Abre o dashboard no navegador
  dashboard --generate  Regenera o dashboard HTML sem abrir

  run <descricao>       Executa tarefa com roteamento inteligente (multi-modalidade)
    --model <id>        Forcar modelo especifico
    --cat <categoria>   Forcar categoria (reasoning|code|creative|simple|analysis)
    --complexity <lvl>  Forcar complexidade (low|high)
    --dry-run           Mostra qual modelo seria usado sem executar

  embed <texto>         Gera embeddings (vetorização / RAG) via gateway
  modality list         Lista as 8 modalidades suportadas
  modality <descricao>  Classifica a modalidade de um pedido (sem executar)
  complexity <desc>     Classifica a complexidade de um pedido (low|high)

  metrics               Exibe metricas resumidas no terminal

CONTINGENCIA:
  modality status       Probe real: online/standby por modalidade
  docs/RUNBOOK.md       Plano de contingencia (o que fazer se o gateway/modelo cair)

GERENCIAMENTO DE HARNESSES:
  new <nome>            Cria um novo harness em harness/<nome>/
  list                  Lista harnesses criados

MODELOS:
  model list            Lista modelos disponiveis no host
  model benchmark       Testa todos os modelos disponiveis (pode levar minutos)
  model test <id>       Testa um modelo especifico

OTIMIZACAO:
  optimize              Gera recomendacoes de otimizacao de roteamento
  report                Gera relatorio completo de ROI
  autoadjust            Ajusta pesos de roteamento automaticamente (beta)
    --force               Aplica pesos sem confirmacao
    --status              Mostra estado atual dos pesos

EXEMPLOS:
  hec run "Refatorar funcao de login"
  hec run "Calcular complexidade de algoritmo" --dry-run
  hec run "Criar API REST" --cat code --model gemini-claude-sonnet-4-5
  hec model list
  hec model benchmark
  hec optimize
  hec dashboard --generate
`);
}

// ---------------------------------------------------------------------------
// INIT
// ---------------------------------------------------------------------------
function cmdInit() {
  console.log('⚡ Inicializando HEC...');
  const dirs = ['harness', 'dashboard', 'metrics', '.opencode/instructions/core', '.opencode/instructions/workflows', '.opencode/memory', '.opencode/specs'];
  const created = [];
  dirs.forEach(d => {
    const p = path.join(__dirname, d);
    if (!require('fs').existsSync(p)) {
      require('fs').mkdirSync(p, { recursive: true });
      created.push(d);
    }
  });
  const metricsFile = path.join(__dirname, 'metrics', 'history.json');
  if (!require('fs').existsSync(metricsFile)) {
    metrics.save(metrics.load());
    created.push('metrics/history.json');
  }
  if (created.length === 0) {
    console.log('  Nada a criar — HEC ja esta inicializado.');
  } else {
    created.forEach(c => console.log(`  Criado: ${c}`));
  }
  console.log('✅ HEC inicializado com sucesso!');
  console.log('  Execute: hec dashboard  (para abrir o dashboard)');
  console.log('  Execute: hec run "descricao da tarefa"  (para testar roteamento)');
}

// ---------------------------------------------------------------------------
// DASHBOARD
// ---------------------------------------------------------------------------
function cmdDashboard(options = {}) {
  if (options.generate) {
    const file = dashboard.generate();
    console.log(`✅ Dashboard regenerado: ${file}`);
    return;
  }
  const file = dashboard.generate();
  console.log(`📊 Abrindo dashboard: ${file}`);
  try {
    execSync(`start "" "${file}"`, { shell: true });
    console.log('✅ Dashboard aberto no navegador');
  } catch {
    console.log(`📁 Abra manualmente: ${file}`);
  }
}

// ---------------------------------------------------------------------------
// RUN
// ---------------------------------------------------------------------------
async function cmdRun(description, options = {}) {
  if (!description) {
    console.error('❌ Uso: hec run <descricao da tarefa>');
    process.exit(1);
  }

  // ── G9: timings por fase (classify → select → call → record) ──────────────
  const t0 = Date.now();
  const timings = { classifyMs: 0, selectMs: 0, callMs: 0, recordMs: 0 };

  // ── Fase 1 (multi-modalidade): detecta a modalidade do pedido ──────────────
  const mod = modality.classifyModality(description);
  if (!modality.isChat(mod.modality)) {
    // Modalidade não-texto (image/video/tts/stt/embedding/web-search/web-fetch)
    await runNonChatModality(mod, description, options);
    return;
  }

  // ── Chat (texto): fluxo original — 5 categorias + combo ────────────────────
  // useCombos: quando HEC_USE_COMBOS=1, delega a seleção ao gateway (combo por categoria)
  if (process.env.HEC_USE_COMBOS === '1' && !options.model) {
    options.useCombos = true;
  }

  // ── G4: roteamento semântico — reclassifica via LLM quando keyword tem baixa confiança ──
  let routingSource = 'keyword';
  if (require('./lib/semantic').isEnabled() && !options.model) {
    const conf = routing.classifyTaskWithConfidence(description);
    if (conf.confidence < 1) {
      const semanticResult = await require('./lib/semantic').classifySemantic(description);
      if (semanticResult && semanticResult.category) {
        options._forcedCategory = semanticResult.category;
        if (semanticResult.complexity && !options.complexity) {
          options.complexity = semanticResult.complexity;
        }
        routingSource = 'semantic';
      }
    }
  }

  const routingResult = routing.selectModel(description, options);
  const selectedModel = options.model || routingResult.model;
  timings.classifyMs = Date.now() - t0;
  timings.selectMs = 0; // selectModel é síncrono e desprezível; mantido para rastreabilidade

  if (options.dryRun) {
    console.log('\n🔍 DRY RUN — Nenhuma execucao realizada');
    console.log('═══════════════════════════════════════');
    console.log(`  Tarefa:       ${description}`);
    console.log(`  Categoria:    ${routingResult.category}`);
    console.log(`  Modelo selecionado: ${selectedModel}`);
    console.log(`  Score:        ${(routingResult.score * 100).toFixed(1)}%`);
    console.log(`  Raciocinio:   ${routingResult.reasoning}`);
    console.log('');
    console.log('  Top 5 candidatos:');
    routingResult.candidates.forEach((c, i) => {
      console.log(`    ${i + 1}. ${c.name} (score: ${(c.score * 100).toFixed(1)}%)`);
    });
    return;
  }

  console.log('\n🚀 EXECUTANDO TAREFA');
  console.log('═══════════════════════════════════════');
  console.log(`  Descricao:    ${description}`);
  console.log(`  Categoria:    ${routingResult.category}`);
  console.log(`  Complexidade: ${routingResult.complexity || 'n/a'}`);
  console.log(`  Modelo:       ${selectedModel}`);
  console.log(`  Score:        ${(routingResult.score * 100).toFixed(1)}%`);
  console.log('───────────────────────────────────────');

  // ── G1: fallback automático — tenta a cadeia [selecionado, candidatos, fallbackModel] ──
  const maxFallback = parseInt(process.env.HEC_MAX_FALLBACK || '3', 10);
  const fallbackInfo = routing.getFallbackChain(description, options);
  const chain = fallbackInfo.chain.slice(0, Math.max(1, maxFallback));

  let successResult = null;
  let lastError = null;
  let attempts = 0;
  let cacheHit = false;
  const startTime = Date.now();

  for (const candidateModel of chain) {
    attempts++;
    if (attempts > 1) {
      console.log(`  ↻ Fallback para: ${candidateModel} (tentativa ${attempts}/${chain.length})`);
    }
    // ── G5: cache por hash exato (modalidade chat + modelo + prompt) ──
    const hit = cache.get('chat', candidateModel, description);
    if (hit) {
      successResult = { result: { success: true, content: hit.response, tokens: null, model: candidateModel }, model: candidateModel, fromCache: true };
      cacheHit = true;
      console.log(`  ⚡ Cache hit (${candidateModel}, ${(hit.ageMs / 1000).toFixed(0)}s atrás)`);
      break;
    }
    try {
      const result = await callProxyPal(candidateModel, description);
      cache.set('chat', candidateModel, description, result.content || '');
      successResult = { result, model: candidateModel };
      break;
    } catch (err) {
      lastError = err;
      if (attempts > 1 || chain.length > 1) {
        console.error(`  ⚠ ${candidateModel} falhou: ${err.message.substring(0, 120)}`);
      }
    }
  }

  const latencyMs = Date.now() - startTime;
  timings.callMs = latencyMs;

  if (successResult) {
    const { result } = successResult;
    const usedModel = successResult.model;

    console.log(`  Status:       ${result.success ? '✅ Sucesso' : '❌ Falha'}`);
    console.log(`  Latencia:     ${latencyMs}ms`);
    if (cacheHit) console.log(`  Fonte:        cache (custo $0)`);
    if (result.tokens) console.log(`  Tokens:       ${result.tokens.in || 0} in / ${result.tokens.out || 0} out`);

    // Calculate estimated cost (0 se veio do cache)
    const modelCaps = require('./lib/routing').getModelCatalog().find(m => m.name === usedModel);
    const costPer1k = modelCaps ? modelCaps.costPer1kTokens : 0.003;
    const estimatedCost = cacheHit ? 0 : ((result.tokens?.in || 0) + (result.tokens?.out || 0)) / 1000 * costPer1k;

    // Calculate precision estimate (based on model's historical performance or reasoning capability)
    const modelHistory = metrics.getModelSummary(usedModel);
    let precision = 0.85; // Default
    if (modelHistory && modelHistory.precision.length > 0) {
      precision = modelHistory.precision.reduce((s, v) => s + v, 0) / modelHistory.precision.length;
    } else if (modelCaps && modelCaps.reasoning) {
      precision = 0.9;
    }

    // Record metrics
    const taskId = metrics.record({
      taskDescription: description,
      category: routingResult.category,
      complexity: routingResult.complexity,
      model: usedModel,
      precision: result.success ? precision : Math.max(precision - 0.3, 0.1),
      cost: estimatedCost,
      latencyMs,
      tokensIn: result.tokens?.in || 0,
      tokensOut: result.tokens?.out || 0,
      passed: result.success,
      routingScore: routingResult.score,
      fallbackAttempts: attempts,
      routingSource,
      cached: cacheHit,
      feature: process.env.HEC_FEATURE || undefined,
      user: process.env.HEC_USER || undefined,
      timings: { ...timings, recordMs: Date.now() - startTime - latencyMs }
    });

    console.log(`  Task ID:      ${taskId}`);
    console.log(`  Custo estim.: $${estimatedCost.toFixed(6)}`);
    if (attempts > 1) console.log(`  Fallbacks:    ${attempts - 1} (modelo final: ${usedModel})`);
    if (process.env.HEC_LOG_LEVEL === 'trace') {
      console.log(`  [trace] timings: classify=${timings.classifyMs}ms select=${timings.selectMs}ms call=${timings.callMs}ms record=${(Date.now() - startTime - latencyMs).toFixed(0)}ms`);
    }

    // Show response preview
    if (result.content) {
      const preview = result.content.substring(0, 200);
      console.log(`\n  Resposta (preview):\n  ${preview}`);
    }
    console.log('═══════════════════════════════════════\n');

  } else {
    console.error(`  ❌ Todos os ${attempts} modelo(s) falharam. Último erro: ${lastError ? lastError.message.substring(0, 200) : 'desconhecido'}`);

    metrics.record({
      taskDescription: description,
      category: routingResult.category,
      complexity: routingResult.complexity,
      model: selectedModel,
      precision: 0,
      cost: 0,
      latencyMs,
      tokensIn: 0,
      tokensOut: 0,
      passed: false,
      error: lastError ? lastError.message : 'todos os fallbacks falharam',
      routingScore: routingResult.score,
      fallbackAttempts: attempts,
      routingSource,
      cached: false,
      feature: process.env.HEC_FEATURE || undefined,
      user: process.env.HEC_USER || undefined,
      timings: { ...timings, recordMs: 0 }
    });
    console.log('═══════════════════════════════════════\n');
  }
}

// ─── STT (spec: modalidade stt — multipart) ─────────────────────────────────
// Faz upload multipart de um arquivo de áudio para /v1/audio/transcriptions.
// Usa boundary manual (sem dependência externa — Node sem FormData nativo).
async function callStt(filePath) {
  const http = require('http');
  const https = require('https');
  const fs = require('fs');
  const executor = require('./lib/executor');
  const model = process.env.HEC_STT_MODEL || 'groq/whisper-large-v3-turbo';

  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new Error(`Arquivo não encontrado: ${abs}`);
  const fileBuf = fs.readFileSync(abs);

  const boundary = '----hec-stt-' + Date.now();
  const parts = [
    `--${boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\n${model}\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${path.basename(abs)}"\r\nContent-Type: application/octet-stream\r\n\r\n`
  ];
  const tail = `\r\n--${boundary}--\r\n`;
  const body = Buffer.concat([Buffer.from(parts[0]), Buffer.from(parts[1]), fileBuf, Buffer.from(tail)]);

  const target = executor.parseExecutorUrl();
  const client = target.protocol === 'https' ? https : http;
  const authHeader = executor.getExecutorApiKey() ? { 'Authorization': 'Bearer ' + executor.getExecutorApiKey() } : {};

  return new Promise((resolve, reject) => {
    const req = client.request({
      hostname: target.hostname,
      port: target.port,
      path: target.path + '/audio/transcriptions',
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
        ...authHeader
      },
      timeout: 120000
    }, (res) => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const data = Buffer.concat(chunks).toString('utf-8');
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode}: ${data.substring(0, 200)}`));
          return;
        }
        try {
          const parsed = JSON.parse(data);
          const text = parsed.text || parsed.data?.text || '';
          resolve({ success: true, content: text || data, raw: parsed });
        } catch (_e) {
          resolve({ success: true, content: data.substring(0, 500), raw: data });
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout (120s)')); });
    req.write(body);
    req.end();
  });
}

async function cmdStt(filePath) {
  if (!filePath) {
    console.error('❌ Uso: hec stt <arquivo-de-audio>');
    console.error('   Ex.: hec stt gravacao.mp3   (wav/mp3/flac/m4a)');
    process.exit(1);
  }
  console.log('\n🎙️ TRANSCRIÇÃO (STT)');
  console.log('═══════════════════════════════════════');
  console.log(`  Arquivo:  ${filePath}`);
  console.log(`  Modelo:   ${process.env.HEC_STT_MODEL || 'groq/whisper-large-v3-turbo'}`);
  console.log('───────────────────────────────────────');
  const startTime = Date.now();
  try {
    const result = await callStt(filePath);
    const latencyMs = Date.now() - startTime;
    console.log(`  Status:   ${result.success ? '✅ Sucesso' : '❌ Falha'}`);
    console.log(`  Latencia: ${latencyMs}ms`);
    console.log(`\n  Transcrição:\n  ${result.content}`);
    console.log('═══════════════════════════════════════\n');
  } catch (err) {
    console.error(`  ❌ Erro: ${err.message}`);
    console.log('═══════════════════════════════════════\n');
  }
}

// ─── Multi-modalidade (Fase 1) ───────────────────────────────────────────────
// Roteia pedidos não-texto (image/video/tts/stt/embedding/web-search/web-fetch)
// para o endpoint correto do gateway. Modelos default por modalidade são
// configuráveis via env HEC_<MODALITY>_MODEL (ex.: HEC_EMBEDDING_MODEL).
const DEFAULT_MODALITY_MODELS = {
  image:      process.env.HEC_IMAGE_MODEL || 'cx/gpt-5.5-image',
  video:      process.env.HEC_VIDEO_MODEL || 'xai/grok-imagine-video',
  tts:        process.env.HEC_TTS_MODEL || 'edge-tts/pt-BR-AntonioNeural',
  stt:        process.env.HEC_STT_MODEL || 'groq/whisper-large-v3-turbo',
  embedding:  process.env.HEC_EMBEDDING_MODEL || 'openrouter/nvidia/llama-nemotron-embed-vl-1b-v2:free',
  'web-search': process.env.HEC_WEB_SEARCH_MODEL || 'tavily',
  'web-fetch': process.env.HEC_WEB_FETCH_MODEL || 'jina-reader',
};

// Payload de cada modalidade (o campo de entrada varia por endpoint).
function buildModalityPayload(modalityName, description, model) {
  switch (modalityName) {
    case 'image':
      return { model, prompt: description, n: 1 };
    case 'video':
      return { model, prompt: description };
    case 'tts':
      return { model, input: description };
    case 'stt':
      // STT exige arquivo multipart — não suportado via `run` (use comando dedicado futuro).
      return null;
    case 'embedding':
      return { model, input: description };
    case 'web-search':
      return { model, query: description, max_results: 5 };
    case 'web-fetch': {
      // Extrai a URL do texto (ex.: "extrair o conteudo dessa url https://...")
      const urlMatch = description.match(/https?:\/\/[^\s"']+/i);
      const url = urlMatch ? urlMatch[0] : description.trim();
      return { model, url, format: 'markdown' };
    }
    default:
      return null;
  }
}

async function runNonChatModality(mod, description, options = {}) {
  const { modality: mName, endpoint, label } = mod;
  const model = options.model || DEFAULT_MODALITY_MODELS[mName];
  const payloadObj = buildModalityPayload(mName, description, model);

  console.log('\n🚀 EXECUTANDO TAREFA (multi-modalidade)');
  console.log('═══════════════════════════════════════');
  console.log(`  Descricao:    ${description}`);
  console.log(`  Modalidade:   ${mName} (${label})`);
  console.log(`  Endpoint:     ${endpoint}`);
  console.log(`  Modelo:       ${model || '(n/a)'}`);
  console.log('───────────────────────────────────────');

  if (options.dryRun) {
    console.log('  🔍 DRY RUN — nenhuma chamada realizada.');
    console.log('═══════════════════════════════════════\n');
    return;
  }

  if (payloadObj === null) {
    console.error(`  ❌ Modalidade '${mName}' exige entrada especial (ex.: arquivo de áudio para STT) — não suportada via \`run\`.`);
    console.log('═══════════════════════════════════════\n');
    return;
  }

  const startTime = Date.now();
  try {
    const result = await callModality(endpoint, payloadObj);
    const latencyMs = Date.now() - startTime;
    console.log(`  Status:       ${result.success ? '✅ Sucesso' : '❌ Falha'}`);
    console.log(`  Latencia:     ${latencyMs}ms`);
    if (result.content) {
      const preview = String(result.content).substring(0, 500);
      console.log(`\n  Resposta (preview):\n  ${preview}`);
    }
    console.log('═══════════════════════════════════════\n');
  } catch (err) {
    console.error(`  ❌ Erro: ${err.message}`);
    console.log('═══════════════════════════════════════\n');
  }
}

// Faz uma única requisição POST a um executor (target = {protocol, hostname, port, path}).
// Resolve com { statusCode, data (string), buf (Buffer), headers }. Rejeita em erro de rede/timeout.
function singleRequest(target, endpoint, payload, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const http = require('http');
    const https = require('https');
    const executor = require('./lib/executor');
    const client = target.protocol === 'https' ? https : http;
    const authHeader = executor.getExecutorApiKey() ? { 'Authorization': 'Bearer ' + executor.getExecutorApiKey() } : {};
    const options = {
      hostname: target.hostname,
      port: target.port,
      path: target.path + endpoint,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: timeoutMs
    };

    const req = client.request(options, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        resolve({ statusCode: res.statusCode, data: buf.toString('utf-8'), buf, headers: res.headers });
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout (60s)')); });
    req.write(payload);
    req.end();
  });
}

// Cascata de gateways (G8): tenta cada URL de HEC_EXECUTOR_URLS até uma responder.
// Retorna { result, url } ou rejeita com o último erro.
async function requestWithGatewayFallback(endpoint, payload, handler) {
  const executor = require('./lib/executor');
  const urls = executor.getExecutorUrls();
  let lastError = null;
  for (const url of urls) {
    const target = executor.parseExecutorUrl(url);
    try {
      const response = await singleRequest(target, endpoint, payload);
      const result = handler(response, url);
      return result;
    } catch (err) {
      lastError = err;
      if (urls.length > 1 && process.env.HEC_LOG_LEVEL === 'trace') {
        console.error(`  [trace] gateway ${url} falhou: ${err.message.substring(0, 100)}`);
      }
    }
  }
  throw lastError || new Error('Nenhum gateway disponível');
}

// Chamada genérica a um endpoint /v1/* (não-chat) com payload JSON.
function callModality(endpoint, payloadObj) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(payloadObj);
    requestWithGatewayFallback(endpoint, payload, (response) => {
      const { statusCode, data, buf, headers } = response;
      if (statusCode >= 400) {
        throw new Error(`HTTP ${statusCode}: ${data.substring(0, 200)}`);
      }
      const contentType = (headers['content-type'] || '').toLowerCase();
      // Resposta binária (TTS: audio/mpeg, image com ?response_format=binary) → salva em arquivo
      if (contentType.includes('audio/') || contentType.includes('image/')) {
        const ext = contentType.includes('audio/') ? 'mp3' : contentType.includes('png') ? 'png' : 'jpg';
        const fs = require('fs');
        const outPath = path.join(process.cwd(), `hec_output_${Date.now()}.${ext}`);
        fs.writeFileSync(outPath, buf);
        return { success: true, content: `(arquivo binário salvo em ${outPath}, ${buf.length} bytes)`, raw: { binary: true, path: outPath, bytes: buf.length, contentType } };
      }
      try {
        const parsed = JSON.parse(data);
        // Resposta de imagem como b64_json → decodifica e salva em arquivo (não despeja base64)
        if (parsed.data?.[0]?.b64_json) {
          const fs = require('fs');
          const b64 = parsed.data[0].b64_json;
          const buf2 = Buffer.from(b64, 'base64');
          const isSvg = buf2.slice(0, 200).toString('utf-8').includes('<svg');
          const ext = isSvg ? 'svg' : 'png';
          const outPath = path.join(process.cwd(), `hec_image_${Date.now()}.${ext}`);
          fs.writeFileSync(outPath, buf2);
          return { success: true, content: `(imagem salva em ${outPath}, ${buf2.length} bytes)`, raw: { image: true, path: outPath, bytes: buf2.length } };
        }
        // Formata a resposta conforme a modalidade (cada endpoint tem shape próprio)
        const content = parsed.data?.[0]?.url
          || parsed.data?.[0]?.embedding
          || parsed.results
          || parsed.content
          || parsed.audio
          || parsed.text
          || data;

        // Preview legível por modalidade
        let formatted = '';
        if (Array.isArray(parsed.results)) {
          // web-search: lista de {title, url, snippet}
          formatted = parsed.results.slice(0, 5).map((r, i) =>
            `${i + 1}. ${r.title || ''}\n   ${r.url || ''}${r.snippet ? '\n   ' + String(r.snippet).substring(0, 120) : ''}`
          ).join('\n');
        } else if (parsed.content && typeof parsed.content === 'object' && parsed.content.text) {
          // web-fetch: { content: { format, text, length } }
          formatted = String(parsed.content.text).substring(0, 400);
        } else if (parsed.title) {
          formatted = `[${parsed.title}] ` + String(parsed.content?.text || parsed.content || '').substring(0, 400);
        } else if (Array.isArray(content)) {
          formatted = JSON.stringify(content).substring(0, 400);
        } else if (typeof content === 'object' && content !== null) {
          formatted = JSON.stringify(content).substring(0, 400);
        } else {
          formatted = String(content).substring(0, 400);
        }

        return { success: true, content: formatted, raw: parsed };
      } catch (_e) {
        return { success: true, content: data.substring(0, 500), raw: data };
      }
    }).then(resolve).catch(reject);
  });
}

function callProxyPal(model, prompt) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Voce e um engenheiro de software senior. Responda de forma concisa e direta.' },
        { role: 'user', content: prompt }
      ],
      max_tokens: 4096,
      temperature: 0.3,
      stream: false
    });

    requestWithGatewayFallback('/v1/chat/completions', payload, (response) => {
      const { statusCode, data } = response;
      if (statusCode >= 400) {
        throw new Error(`HTTP ${statusCode}: ${data.substring(0, 200)}`);
      }
      try {
        const parsed = JSON.parse(data);
        if (parsed.error) {
          throw new Error(parsed.error.message || parsed.error);
        }
        return {
          success: true,
          content: parsed.choices?.[0]?.message?.content || '',
          tokens: {
            in: parsed.usage?.prompt_tokens || 0,
            out: parsed.usage?.completion_tokens || 0
          },
          model: parsed.model,
          raw: parsed
        };
      } catch (e) {
        throw new Error(`Falha ao parsear resposta: ${e.message}`);
      }
    }).then(resolve).catch(reject);
  });
}

// ---------------------------------------------------------------------------
// METRICS
// ---------------------------------------------------------------------------
function cmdMetrics() {
  const summary = metrics.getSummary();
  const models = metrics.getModelSummary();

  console.log('\n📊 METRICAS HEC');
  console.log('═══════════════════════════════════════');
  console.log(`  Total de tasks:     ${summary.totalTasks}`);
  if (summary.totalTasks === 0) {
    console.log('  Nenhum dado ainda. Execute "hec run <tarefa>".');
    return;
  }
  console.log(`  Precisao media:     ${(summary.avgPrecision * 100).toFixed(1)}%`);
  console.log(`  Custo total:        $${summary.totalCost.toFixed(4)}`);
  console.log(`  Latencia media:     ${summary.avgLatency.toFixed(0)}ms`);
  console.log(`  Taxa de sucesso:    ${(summary.passRate * 100).toFixed(1)}%`);
  console.log('───────────────────────────────────────');
  console.log('  POR MODELO:');
  Object.entries(models)
    .sort((a, b) => {
      const ap = a[1].precision.reduce((s, v) => s + v, 0) / a[1].precision.length;
      const bp = b[1].precision.reduce((s, v) => s + v, 0) / b[1].precision.length;
      return bp - ap;
    })
    .forEach(([name, data]) => {
      const p = (data.precision.reduce((s, v) => s + v, 0) / data.precision.length * 100).toFixed(1);
      const c = data.cost.reduce((s, v) => s + v, 0).toFixed(4);
      const l = (data.latency.reduce((s, v) => s + v, 0) / data.latency.length).toFixed(0);
      const r = data.count > 0 ? ((data.passed / data.count) * 100).toFixed(1) : '0.0';
      console.log(`    ${name}: ${p}% precisao, $${c} custo, ${l}ms lat., ${data.count} tasks, ${r}% sucesso`);
    });
}

// ---------------------------------------------------------------------------
// NEW HARNESS
// ---------------------------------------------------------------------------
function cmdNew(name) {
  if (!name) {
    console.error('❌ Uso: hec new <nome-do-harness>');
    process.exit(1);
  }
  const fs = require('fs');
  const harnessPath = path.join(__dirname, 'harness', name);
  if (fs.existsSync(harnessPath)) {
    console.error(`❌ Harness "${name}" ja existe.`);
    process.exit(1);
  }

  const dirs = [
    '.opencode/instructions/core', '.opencode/instructions/workflows',
    '.opencode/memory', '.opencode/specs'
  ];
  dirs.forEach(d => fs.mkdirSync(path.join(harnessPath, d), { recursive: true }));

  fs.writeFileSync(path.join(harnessPath, 'opencode.json'), JSON.stringify({
    name, version: '1.0.0',
    description: `Harness criado pelo HEC`,
    instructions: ['../AGENTS.md', './instructions/core/*.md', './instructions/workflows/*.md'],
    tools: { bash: true, read: true, write: true, edit: true, glob: true, grep: true, webfetch: true, task: true }
  }, null, 2));

  fs.writeFileSync(path.join(harnessPath, 'AGENTS.md'),
    `# ${name}\n\n> Harness criado pelo Harness Engineering Creator (HEC)\n\n## Contexto\n\nEste harness foi gerado automaticamente pelo HEC.\n\n- Criado em: ${new Date().toISOString()}\n- Versao: 1.0.0\n`);

  // Create initial SKILL.md for the harness
  fs.writeFileSync(path.join(harnessPath, '.opencode', 'instructions', 'core', 'context.md'),
    `# ${name} — Contexto\n\nHarness gerado pelo HEC para fins de ${name}.\n`);

  console.log(`✅ Harness "${name}" criado em: harness/${name}/`);
}

// ---------------------------------------------------------------------------
// LIST
// ---------------------------------------------------------------------------
function cmdList() {
  const fs = require('fs');
  const dir = path.join(__dirname, 'harness');
  if (!fs.existsSync(dir)) {
    console.log('Nenhum harness criado ainda. Use: hec new <nome>');
    return;
  }
  const items = fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isDirectory());
  if (items.length === 0) {
    console.log('Nenhum harness criado ainda. Use: hec new <nome>');
    return;
  }
  console.log('\n📦 HARNESSES CRIADOS:');
  items.forEach(item => {
    const cfg = path.join(dir, item, 'opencode.json');
    let ver = '';
    if (fs.existsSync(cfg)) {
      try { ver = 'v' + JSON.parse(fs.readFileSync(cfg, 'utf-8')).version; } catch {}
    }
    console.log(`  \u2022 ${item} ${ver}`);
  });
}

// ---------------------------------------------------------------------------
// MODEL COMMANDS
// ---------------------------------------------------------------------------
async function cmdModelList() {
  console.log('\n🔍 Detectando modelos disponiveis...');
  const available = await models.detectAvailableModels();
  const catalog = routing.getModelCatalog();

  if (available.length === 0) {
    console.log('  Nenhum modelo detectado via ProxyPal.');
    console.log('  Verifique se o ProxyPal esta rodando em http://127.0.0.1:8317');
    console.log('\n  Catalogo de modelos conhecidos:');
    catalog.forEach(m => {
      console.log(`    \u2022 ${m.name} (${m.contextLabel}, ${m.reasoning ? 'com raciocinio' : 'sem raciocinio'}, $${m.costPer1kTokens}/1k tokens)`);
    });
    return;
  }

  console.log(`\n  Modelos detectados (${available.length}):`);
  available.forEach(m => {
    const info = catalog.find(c => c.name === m.id);
    const suffix = info ? ` | ${info.contextLabel} | $${info.costPer1kTokens}/1k | ${info.reasoning ? '🧠 raciocinio' : '⚡ rapido'}` : '';
    console.log(`    \u2022 ${m.id}${suffix}`);
  });
}

async function cmdModelTest(modelId) {
  if (!modelId) {
    console.error('❌ Uso: hec model test <model-id>');
    console.log('  Exemplo: hec model test gemini-2.5-flash');
    process.exit(1);
  }
  console.log(`\n🧪 Testando modelo: ${modelId}`);
  console.log('───────────────────────────────────────');
  const result = await models.benchmarkModel(modelId, 30000);
  console.log(`  Status:   ${result.success ? '✅ OK' : '❌ Falha'}`);
  console.log(`  Latencia: ${result.latencyMs}ms`);
  console.log(`  Tokens:   ${result.tokensIn} in / ${result.tokensOut} out`);
  if (result.error) console.log(`  Erro:     ${result.error}`);
}

async function cmdModelBenchmark() {
  console.log('\n🧪 Benchmark de modelos (isso pode levar varios minutos)...');
  console.log('  Testando ate 3 modelos simultaneamente...\n');
  const results = await models.benchmarkAllModels(3);

  console.log('═══════════════════════════════════════');
  console.log('  RESULTADOS DO BENCHMARK');
  console.log('═══════════════════════════════════════');

  const successful = results.filter(r => r.success).sort((a, b) => a.latencyMs - b.latencyMs);
  const failed = results.filter(r => !r.success);

  successful.forEach(r => {
    console.log(`  ✅ ${r.model}`);
    console.log(`     Latencia: ${r.latencyMs}ms | Tokens: ${r.tokensIn}/${r.tokensOut}`);
  });

  if (failed.length > 0) {
    console.log('\n  ❌ Falhas:');
    failed.forEach(r => console.log(`     ${r.model}: ${r.error || 'sem resposta'}`));
  }

  console.log(`\n  Total: ${results.length} modelos (${successful.length} OK, ${failed.length} falhas)`);
}

// ---------------------------------------------------------------------------
// OPTIMIZE & REPORT
// ---------------------------------------------------------------------------
function cmdOptimize() {
  const recommendations = optimize.getRecommendations();
  const models = metrics.getModelSummary();

  console.log('\n🔧 RECOMENDACOES DE OTIMIZACAO');
  console.log('═══════════════════════════════════════');

  if (!recommendations.ready) {
    console.log(`  ${recommendations.message}`);
    return;
  }

  if (recommendations.recommendations.length === 0) {
    console.log('  Nenhuma recomendacao disponivel ainda.');
    console.log('  Execute mais tarefas para gerar dados.');
    return;
  }

  console.log('  Melhores modelos por categoria:');
  recommendations.recommendations.forEach(r => {
    const imp = r.vsDefault ? ((r.vsDefault.improvement) * 100).toFixed(1) : 'N/A';
    console.log(`\n    📂 ${r.category} — ${r.description}`);
    console.log(`       Recomendado: ${r.recommendedModel} (score: ${(r.score * 100).toFixed(1)}%)`);
    console.log(`       Precisao:    ${(r.precision * 100).toFixed(1)}%`);
    console.log(`       Custo med:   $${r.avgCost.toFixed(4)}`);
    console.log(`       Latencia:    ${r.avgLatency.toFixed(0)}ms`);
    console.log(`       Tasks analisadas: ${r.tasksAnalyzed}`);
    if (r.vsDefault) {
      console.log(`       Vs padrao (${r.vsDefault.defaultModel}): ${imp}% de melhoria`);
    }
  });
}

function cmdReport() {
  const report = optimize.generateReport();

  console.log('\n📋 RELATORIO COMPLETO HEC');
  console.log('═══════════════════════════════════════');

  if (!report.summary || report.summary.totalTasks === 0) {
    console.log('  Nenhum dado disponivel. Execute tarefas primeiro.');
    return;
  }

  console.log(`  Gerado em:    ${new Date(report.generatedAt).toLocaleString('pt-BR')}`);
  console.log('');
  console.log('  📊 RESUMO GERAL');
  console.log(`  Total tasks:  ${report.summary.totalTasks}`);
  console.log(`  Precisao:     ${(report.summary.avgPrecision * 100).toFixed(1)}%`);
  console.log(`  Custo total:  $${report.summary.totalCost.toFixed(4)}`);
  console.log(`  Latencia med: ${report.summary.avgLatency.toFixed(0)}ms`);
  console.log(`  Sucesso:      ${(report.summary.passRate * 100).toFixed(1)}%`);
  console.log('');

  if (report.modelStats.length > 0) {
    console.log('  🏆 RANKING DE MODELOS');
    report.modelStats.forEach((m, i) => {
      console.log(`  ${i + 1}. ${m.name} — ${(m.avgPrecision * 100).toFixed(1)}% | $${m.totalCost.toFixed(4)} | ${m.avgLatency.toFixed(0)}ms | ${m.count} tasks`);
    });
  }

  if (report.projectedROI) {
    console.log('');
    console.log('  💰 PROJECAO DE ROI');
    console.log(`  Taxa de sucesso atual: ${report.projectedROI.currentPassRate}`);
    console.log(`  Melhor modelo:         ${report.projectedROI.bestModel}`);
    console.log(`  Economia estimada:     ${report.projectedROI.estimatedSavings}`);
    console.log(`  Sugestao:              ${report.projectedROI.suggestion}`);
  }

  if (report.recommendations.ready && report.recommendations.recommendations.length > 0) {
    console.log('');
    console.log('  🔧 RECOMENDACOES');
    report.recommendations.recommendations.forEach(r => {
      console.log(`  • ${r.category}: use ${r.recommendedModel} (score: ${(r.score * 100).toFixed(1)}%)`);
    });
  }
}

// ---------------------------------------------------------------------------
// AUTO-ADJUST
// ---------------------------------------------------------------------------
function cmdAutoAdjust(options = {}) {
  if (options.status) {
    const status = autoadjust.getStatus();
    console.log('\n⚙️  AUTO-ADJUST — STATUS DOS PESOS');
    console.log('═══════════════════════════════════════');
    if (status.totalOverrides === 0) {
      console.log('  Nenhum override ativo. Todos os pesos sao os defaults.');
    } else {
      console.log(`  ${status.totalOverrides} override(s) ativo(s) em:`);
      status.overrides.forEach(o => {
        const w = o.weight;
        console.log(`    📂 ${o.category}: precision=${w.precision}, cost=${w.cost}, latency=${w.latency}`);
        if (o.changed.length > 0) {
          console.log(`       Alterado: ${o.changed.join(', ')}`);
        }
      });
    }
    console.log(`  Config: ${status.configFile}`);
    return;
  }

  console.log('\n📊 AUTO-ADJUST — ANALISANDO DADOS HISTORICOS');
  console.log('═══════════════════════════════════════');
  const analysis = autoadjust.analyzeWeights();

  console.log(`  Total de tarefas analisadas: ${analysis.totalTasksAnalyzed}`);
  console.log('');

  if (!analysis.ready) {
    console.log('  Nao ha dados suficientes para ajuste.');
    console.log('  Execute mais tarefas com "hec run" primeiro.');
    return;
  }

  analysis.recommendations.forEach(r => {
    if (!r.ready) {
      console.log(`  ⏸️  ${r.category}: ${r.message}`);
      return;
    }
    console.log(`  📂 ${r.category} (${r.tasksAnalyzed} tasks, ${r.modelsUsed} modelos)`);
    console.log(`     Atual:   p=${r.currentWeight.precision} c=${r.currentWeight.cost} l=${r.currentWeight.latency}`);
    console.log(`     Recom.:  p=${r.recommendedWeight.precision} c=${r.recommendedWeight.cost} l=${r.recommendedWeight.latency}`);
    console.log(`     Motivo:  ${r.reasoning}`);
    if (r.changed) {
      console.log(`     ✅ Peso alterado`);
    } else {
      console.log(`     ➖ Peso ja otimizado`);
    }
    console.log('');
  });

  if (!analysis.hasChanges) {
    console.log('  Nenhuma alteracao necessaria — pesos ja estao otimizados.');
    return;
  }

  if (options.force) {
    const result = autoadjust.applyWeights(analysis.weightsChanged);
    console.log(`✅ ${result.count} peso(s) aplicado(s) em: ${result.savedTo}`);
    console.log('   Execute "hec dashboard" para ver o dashboard atualizado.');
  } else {
    console.log('  Para aplicar os pesos recomendados, execute:');
    console.log('    hec autoadjust --force');
    console.log('  Ou analise manualmente antes de aplicar.');
  }
}

// ---------------------------------------------------------------------------
// EMBED (Fase 2a — embeddings via gateway; o modelo nvidia free já funciona)
// ---------------------------------------------------------------------------
const EMBEDDING_ENDPOINT = '/embeddings';

async function cmdEmbed(text) {
  if (!text) {
    console.error('❌ Uso: hec embed <texto>');
    process.exit(1);
  }
  const mName = 'embedding';
  const model = process.env.HEC_EMBEDDING_MODEL || DEFAULT_MODALITY_MODELS.embedding;
  const payload = { model, input: text };

  console.log('\n🧮 EMBEDDING');
  console.log('═══════════════════════════════════════');
  console.log(`  Modelo:   ${model}`);
  console.log(`  Input:    ${text.substring(0, 60)}${text.length > 60 ? '...' : ''}`);
  console.log('───────────────────────────────────────');

  const startTime = Date.now();
  try {
    const result = await callModality(EMBEDDING_ENDPOINT, payload);
    const latencyMs = Date.now() - startTime;
    console.log(`  Status:   ${result.success ? '✅ Sucesso' : '❌ Falha'}`);
    console.log(`  Latencia: ${latencyMs}ms`);
    const emb = result.raw?.data?.[0]?.embedding;
    if (Array.isArray(emb)) {
      console.log(`  Dimensão: ${emb.length}`);
      console.log(`  Preview:  [${emb.slice(0, 8).map(v => v.toFixed(5)).join(', ')}...]`);
    } else if (result.content) {
      console.log(`  Resposta: ${String(result.content).substring(0, 200)}`);
    }
    console.log('═══════════════════════════════════════\n');
  } catch (err) {
    console.error(`  ❌ Erro: ${err.message}`);
    console.log('═══════════════════════════════════════\n');
  }
}

// ---------------------------------------------------------------------------
// MODALITY (Fase 1 — inspecionar/classificar modalidade)
// ---------------------------------------------------------------------------
function cmdModalityList() {
  console.log('\n🎯 MODALIDADES (Fase 1 — multi-modalidade)');
  console.log('═══════════════════════════════════════');
  modality.getModalityDefinitions().forEach(m => {
    console.log(`  ${m.modality.padEnd(12)} ${m.endpoint.padEnd(22)} ${m.label}`);
  });
  console.log('═══════════════════════════════════════');
  console.log('  Use: hec modality "<descricao>" para classificar um pedido.');
  console.log('       hec run "<descricao>" para executar (roteia por modalidade).');
}

function cmdModalityDryRun(description) {
  const m = modality.classifyModality(description);
  console.log('\n🔍 CLASSIFICAÇÃO DE MODALIDADE');
  console.log('═══════════════════════════════════════');
  console.log(`  Descricao:  ${description}`);
  console.log(`  Modalidade: ${m.modality} (${m.label})`);
  console.log(`  Endpoint:   ${m.endpoint}`);
  console.log('═══════════════════════════════════════');
}

// ─── COMPLEXIDADE (spec complexity-routing) ─────────────────────────────────
function cmdComplexityDryRun(description) {
  const r = routing.classifyComplexity(description);
  console.log('\n🧠 CLASSIFICAÇÃO DE COMPLEXIDADE');
  console.log('═══════════════════════════════════════');
  console.log(`  Descricao:  ${description}`);
  console.log(`  Nível:      ${r.level.toUpperCase()}`);
  console.log(`  Score:      ${r.score}`);
  console.log(`  Sinais:     alta=${r.signals.highHits} baixa=${r.signals.lowHits} tamanho=${r.signals.sizeScore} (${r.signals.wordCount} palavras, ${r.signals.requirementCount} requisitos, sequência=${r.signals.hasSequence})`);
  console.log('═══════════════════════════════════════');
}

// ---------------------------------------------------------------------------
// MODALITY STATUS — detecta online/standby de cada modalidade (probe real)
// ---------------------------------------------------------------------------
const MODALITY_DISCOVERY = {
  chat: '/models',
  image: '/models/image',
  video: '/models/video',
  tts: '/models/tts',
  stt: '/models/stt',
  embedding: '/models/embedding',
  'web-search': '/models/web',
  'web-fetch': '/models/web',
};

// Modalidades que exigem conta paga / backend dedicado (standby por design até ativar)
const STANDBY_REASON = {
  image: 'conta de geração de imagem (ChatGPT Plus/Pro, Gemini, etc.)',
  video: 'conta xAI (grok-imagine-video)',
  tts: 'provedor TTS (ElevenLabs, OpenAI, edge-tts, etc.)',
  stt: 'provedor STT (Groq/Whisper, Deepgram, etc.)',
  'web-search': 'chave Tavily/Brave/Exa',
  'web-fetch': 'chave Firecrawl/Jina/Tavily',
};

async function cmdModalityStatus() {
  console.log('\n📡 STATUS DAS MODALIDADES (probe real no gateway)');
  console.log('═══════════════════════════════════════');
  const results = await snapshotModalities();

  for (const r of results) {
    const status = r.online ? '🟢 online' : '⚪ standby';
    let line = `  ${status.padEnd(12)} ${r.modality.padEnd(12)}`;
    if (r.online) {
      line += `respondendo (${r.detail || 'ok'})`;
    } else {
      line += `aguardando backend — requer ${STANDBY_REASON[r.modality] || 'credencial'}`;
    }
    console.log(line);
  }
  console.log('═══════════════════════════════════════');
  console.log('  standby = estrutura pronta, aguardando backend/credencial.');
  console.log('  Ative no 9router (dashboard → Providers) e rode `hec modality status` de novo.');
}

// Snapshot { modality: online } para todas as modalidades (reutilizado pelo watchdog G7).
async function snapshotModalities() {
  const defs = modality.getModalityDefinitions();
  return Promise.all(defs.map(async (def) => {
    const probe = await probeModality(def.modality);
    return { ...def, ...probe };
  }));
}

// ─── G7: watchdog — monitora transições online↔offline e loga alertas ───────
async function cmdWatchdog(options = {}) {
  const intervalMs = parseInt(options.intervalMs || process.env.HEC_WATCH_INTERVAL || '60000', 10);
  const once = options.once || process.argv.includes('--once');

  console.log(`\n🐕 WATCHDOG — monitorando modalidades (intervalo ${Math.round(intervalMs / 1000)}s${once ? ', uma vez' : ''})`);
  console.log('═══════════════════════════════════════');
  console.log(`  Alertas em: ${alerts.ALERTS_FILE}`);
  console.log('  (Ctrl+C para parar)\n');

  let previous = null;

  const tick = async () => {
    const results = await snapshotModalities();
    const current = {};
    for (const r of results) current[r.modality] = r.online;

    if (previous) {
      const transitions = alerts.diffStates(previous, current);
      for (const t of transitions) {
        const arrow = t.to === 'online' ? '🟢 voltou' : '🔴 caiu';
        console.log(`  [${new Date(t.timestamp).toLocaleTimeString('pt-BR')}] ${arrow} ${t.modality}`);
        alerts.logAlert(t);
      }
      if (transitions.length === 0 && process.env.HEC_LOG_LEVEL === 'trace') {
        console.log(`  [trace] sem mudanças (${Object.keys(current).length} modalidades)`);
      }
    } else {
      console.log('  Primeira leitura — baseline estabelecido.');
      const offline = Object.entries(current).filter(([, on]) => !on).map(([k]) => k);
      if (offline.length) console.log(`  ⚠ Já em standby: ${offline.join(', ')}`);
    }
    previous = current;
  };

  await tick();
  if (once) return;

  const timer = setInterval(tick, intervalMs);
  process.on('SIGINT', () => { clearInterval(timer); process.exit(0); });
}

// Faz um probe real em uma modalidade (chamada mínima) e retorna { online, detail }.
async function probeModality(modalityName) {
  const http = require('http');
  const https = require('https');
  const executor = require('./lib/executor');

  // STT: probe real via multipart (WAV silencioso de 0.1s em memória).
  if (modalityName === 'stt') {
    return probeStt();
  }
  // Vídeo: sem backend free/noAuth — permanece standby por design.
  if (modalityName === 'video') {
    return { online: false, detail: 'sem provedor free' };
  }

  const probe = buildProbePayload(modalityName);
  if (!probe) return { online: false, detail: 'não testável' };

  const target = executor.parseExecutorUrl();
  const client = target.protocol === 'https' ? https : http;
  const authHeader = executor.getExecutorApiKey() ? { 'Authorization': 'Bearer ' + executor.getExecutorApiKey() } : {};

  return new Promise((resolve) => {
    const payload = JSON.stringify(probe.body);
    // image/video são lentos (~20-30s); os demais são rápidos. Timeout maior para não
    // marcar falsamente como standby.
    const probeTimeout = (probe.endpoint === '/images/generations' || probe.endpoint === '/videos/generations') ? 60000 : 20000;
    const req = client.request({
      hostname: target.hostname,
      port: target.port,
      path: target.path + probe.endpoint,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader, 'Content-Length': Buffer.byteLength(payload) },
      timeout: probeTimeout
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        const ok = res.statusCode < 400;
        resolve({ online: ok, detail: ok ? `HTTP ${res.statusCode}` : `HTTP ${res.statusCode}` });
      });
    });
    req.on('error', () => resolve({ online: false, detail: 'sem conexão' }));
    req.on('timeout', () => { req.destroy(); resolve({ online: false, detail: 'timeout' }); });
    req.write(payload);
    req.end();
  });
}

// Probe STT real: envia um WAV silencioso de 0.1s via multipart.
function probeStt() {
  const http = require('http');
  const https = require('https');
  const executor = require('./lib/executor');
  const model = process.env.HEC_STT_MODEL || 'groq/whisper-large-v3-turbo';

  // WAV PCM 16-bit mono 16kHz, 0.1s de silêncio (1600 samples)
  const sampleCount = 1600;
  const wavBuf = Buffer.alloc(44 + sampleCount * 2);
  wavBuf.write('RIFF', 0); wavBuf.writeUInt32LE(36 + sampleCount * 2, 4); wavBuf.write('WAVE', 8);
  wavBuf.write('fmt ', 12); wavBuf.writeUInt32LE(16, 16); wavBuf.writeUInt16LE(1, 20);
  wavBuf.writeUInt16LE(1, 22); wavBuf.writeUInt32LE(16000, 24); wavBuf.writeUInt32LE(32000, 28);
  wavBuf.writeUInt16LE(2, 32); wavBuf.writeUInt16LE(16, 34);
  wavBuf.write('data', 36); wavBuf.writeUInt32LE(sampleCount * 2, 40);
  // silêncio = zeros (já é o default)

  const boundary = '----hec-probe-' + Date.now();
  const pre = `--${boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\n${model}\r\n` +
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="probe.wav"\r\nContent-Type: audio/wav\r\n\r\n`;
  const tail = `\r\n--${boundary}--\r\n`;
  const body = Buffer.concat([Buffer.from(pre), wavBuf, Buffer.from(tail)]);

  const target = executor.parseExecutorUrl();
  const client = target.protocol === 'https' ? https : http;
  const authHeader = executor.getExecutorApiKey() ? { 'Authorization': 'Bearer ' + executor.getExecutorApiKey() } : {};

  return new Promise((resolve) => {
    const req = client.request({
      hostname: target.hostname,
      port: target.port,
      path: target.path + '/audio/transcriptions',
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
        ...authHeader
      },
      timeout: 30000
    }, (res) => {
      res.resume();
      res.on('end', () => resolve({ online: res.statusCode < 400, detail: `HTTP ${res.statusCode}` }));
    });
    req.on('error', () => resolve({ online: false, detail: 'sem conexão' }));
    req.on('timeout', () => { req.destroy(); resolve({ online: false, detail: 'timeout' }); });
    req.write(body);
    req.end();
  });
}

// Payload mínimo de probe por modalidade (o modelo default vem de DEFAULT_MODALITY_MODELS).
function buildProbePayload(modalityName) {
  switch (modalityName) {
    case 'chat':
      return { endpoint: '/chat/completions', body: { model: 'kr/deepseek-3.2', messages: [{ role: 'user', content: 'ok' }], max_tokens: 5, stream: false } };
    case 'image':
      return { endpoint: '/images/generations', body: { model: DEFAULT_MODALITY_MODELS.image, prompt: 'a simple red circle on white background', n: 1 } };
    case 'tts':
      return { endpoint: '/audio/speech', body: { model: DEFAULT_MODALITY_MODELS.tts, input: 'test' } };
    case 'embedding':
      return { endpoint: '/embeddings', body: { model: DEFAULT_MODALITY_MODELS.embedding, input: 'test' } };
    case 'web-search':
      return { endpoint: '/search', body: { model: DEFAULT_MODALITY_MODELS['web-search'], query: 'test', max_results: 1 } };
    case 'web-fetch':
      return { endpoint: '/web/fetch', body: { model: DEFAULT_MODALITY_MODELS['web-fetch'], url: 'https://example.com', format: 'markdown' } };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
async function main() {
  const cmd = process.argv[2];
  const arg = process.argv[3];
  const arg2 = process.argv[4];

  switch (cmd) {
    case 'init': cmdInit(); break;

    case 'dashboard':
      cmdDashboard({ generate: arg === '--generate', open: arg !== '--generate' });
      break;

    case 'run':
      await cmdRun(arg, {
        model: process.argv.find(a => a.startsWith('--model='))?.split('=')[1] || process.argv.find((a, i) => a === '--model' && process.argv[i + 1]) ? process.argv[process.argv.indexOf('--model') + 1] : null,
        dryRun: process.argv.includes('--dry-run'),
        complexity: process.argv.find(a => a.startsWith('--complexity='))?.split('=')[1] || (process.argv.includes('--complexity') ? process.argv[process.argv.indexOf('--complexity') + 1] : null),
        excludeModels: null
      });
      break;

    case 'complexity':
      if (arg) cmdComplexityDryRun(arg);
      else console.log('Uso: hec complexity <descricao-do-pedido>');
      break;

    case 'embed':
      await cmdEmbed(arg);
      break;

    case 'stt':
      await cmdStt(arg);
      break;

    case 'modality':
      if (arg === 'list') cmdModalityList();
      else if (arg === 'status') await cmdModalityStatus();
      else if (arg) cmdModalityDryRun(arg);
      else console.log('Uso: hec modality list | status | <descricao-do-pedido>');
      break;

    case 'watchdog':
      await cmdWatchdog({ once: process.argv.includes('--once') });
      break;

    case 'metrics': cmdMetrics(); break;

    case 'new': cmdNew(arg); break;

    case 'list': cmdList(); break;

    case 'model':
      switch (arg) {
        case 'list': await cmdModelList(); break;
        case 'test': await cmdModelTest(arg2); break;
        case 'benchmark': await cmdModelBenchmark(); break;
        default: console.log('Uso: hec model list|test <id>|benchmark');
      }
      break;

    case 'optimize': cmdOptimize(); break;

    case 'report': cmdReport(); break;

    case 'autoadjust':
      cmdAutoAdjust({
        force: process.argv.includes('--force'),
        status: process.argv.includes('--status')
      });
      break;

    case 'help':
    default: printHelp();
  }
}

main().catch(err => {
  console.error('Erro:', err.message);
  process.exit(1);
});
