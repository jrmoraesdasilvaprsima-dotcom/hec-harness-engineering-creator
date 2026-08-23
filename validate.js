#!/usr/bin/env node
/**
 * HEC Validação — golden set de classificação (categoria + modalidade) + E2E opcional.
 *
 * Uso:
 *   node validate.js                      # classificação offline (5 categorias + 8 modalidades)
 *   node validate.js --e2e                # + execução real (chat + embedding via gateway)
 *
 * Env:
 *   HEC_EXECUTOR_URL      — executor (padrão http://127.0.0.1:8317/v1)
 *   HEC_EXECUTOR_API_KEY  — chave Bearer opcional
 *   HEC_USE_COMBOS        — "1" delega seleção ao gateway (combo por categoria)
 */
const { execSync } = require('child_process');
const routing = require('./lib/routing');
const modality = require('./lib/modality');

const GOLDEN_CATEGORY = [
  { expected: 'reasoning', task: 'calcular a integral definida e provar o teorema de pitagoras' },
  { expected: 'code',      task: 'implementar uma funcao rest api para autenticacao de usuarios' },
  { expected: 'creative',  task: 'escrever um texto criativo para uma landing page de marketing' },
  { expected: 'simple',    task: 'formatar e converter uma lista de nomes para ordenar' },
  { expected: 'analysis',  task: 'analisar os logs extensos de um relatorio e auditar os dados' },
];

const GOLDEN_MODALITY = [
  { expected: 'chat',       task: 'calcular a derivada de f(x)=x^2' },
  { expected: 'image',      task: 'gerar uma imagem de um gato aquarela' },
  { expected: 'video',      task: 'gerar um video de um por do sol' },
  { expected: 'tts',        task: 'transformar texto em voz' },
  { expected: 'stt',        task: 'transcrever o audio da gravacao' },
  { expected: 'embedding',  task: 'vetorizar este documento para busca semantica' },
  { expected: 'web-search', task: 'buscar na web sobre o novo modelo' },
  { expected: 'web-fetch',  task: 'extrair o conteudo dessa url' },
];

const GOLDEN_COMPLEXITY = [
  { expected: 'low',  task: 'criar uma função que soma dois números' },
  { expected: 'low',  task: 'formatar uma lista de nomes em maiúsculas' },
  { expected: 'low',  task: 'um exemplo de hello world em python' },
  { expected: 'low',  task: 'escrever um script de backup' },
  { expected: 'low',  task: 'renomear variáveis para snake_case' },
  { expected: 'high', task: 'refatorar a arquitetura de microsserviços para concorrência e consistência transacional' },
  { expected: 'high', task: 'implementar sistema distribuído com fila de mensagens e replicação de banco' },
  { expected: 'high', task: 'debugar race condition e memory leak em produção' },
  { expected: 'high', task: 'migrar monólito legado para microsserviços com autenticação OAuth' },
  { expected: 'high', task: 'otimizar a performance do algoritmo de ordenação' },
];

let pass = 0;
let fail = 0;

console.log('\n🧪 VALIDACAO HEC — Classificacao de CATEGORIA (golden set)');
console.log('═══════════════════════════════════════════════');
for (const g of GOLDEN_CATEGORY) {
  const got = routing.classifyTask(g.task);
  const ok = got === g.expected;
  if (ok) pass++; else fail++;
  console.log(`  ${ok ? '✅' : '❌'} esperado=${g.expected.padEnd(10)} obtido=${got.padEnd(10)} | ${g.task}`);
}
console.log(`  → ${pass}/${GOLDEN_CATEGORY.length} acertos`);

console.log('\n🧪 VALIDACAO HEC — Classificacao de MODALIDADE (golden set)');
console.log('═══════════════════════════════════════════════');
let mpass = 0;
let mfail = 0;
for (const g of GOLDEN_MODALITY) {
  const got = modality.classifyModality(g.task).modality;
  const ok = got === g.expected;
  if (ok) mpass++; else mfail++;
  console.log(`  ${ok ? '✅' : '❌'} esperado=${g.expected.padEnd(12)} obtido=${got.padEnd(12)} | ${g.task}`);
}
console.log(`  → ${mpass}/${GOLDEN_MODALITY.length} acertos`);

console.log('\n🧪 VALIDACAO HEC — Classificacao de COMPLEXIDADE (golden set)');
console.log('═══════════════════════════════════════════════');
let cpass = 0;
let cfail = 0;
for (const g of GOLDEN_COMPLEXITY) {
  const got = routing.classifyComplexity(g.task).level;
  const ok = got === g.expected;
  if (ok) cpass++; else cfail++;
  console.log(`  ${ok ? '✅' : '❌'} esperado=${g.expected.padEnd(6)} obtido=${got.padEnd(6)} | ${g.task}`);
}
console.log(`  → ${cpass}/${GOLDEN_COMPLEXITY.length} acertos`);

pass += mpass + cpass;
fail += mfail + cfail;

console.log('═══════════════════════════════════════════════');
console.log(`  Resultado geral: ${pass}/${GOLDEN_CATEGORY.length + GOLDEN_MODALITY.length + GOLDEN_COMPLEXITY.length} acertos`);

if (process.argv.includes('--e2e')) {
  console.log('\n🚀 VALIDACAO E2E — execucao real (chat)');
  console.log('═══════════════════════════════════════════════');
  try {
    const out = execSync('node cli.js run "calcular a derivada de f(x)=x^2"', {
      encoding: 'utf-8', timeout: 90000, env: { ...process.env }
    });
    const ok = /Status:\s+✅ Sucesso/.test(out);
    const resp = (out.match(/Resposta \(preview\):\s*\n?\s*([^\n]+)/) || [])[1] || '';
    console.log(`  Status: ${ok ? '✅ Sucesso' : '❌ Falha'}`);
    if (resp) console.log(`  Resposta: ${resp.trim()}`);
  } catch (e) {
    console.log('  ❌ Erro na execucao E2E (chat):', e.message.split('\n')[0]);
  }

  console.log('\n🚀 VALIDACAO E2E — execucao real (embedding)');
  console.log('═══════════════════════════════════════════════');
  try {
    const out = execSync('node cli.js embed "teste de embedding"', {
      encoding: 'utf-8', timeout: 90000, env: { ...process.env }
    });
    const ok = /Status:\s+✅ Sucesso/.test(out);
    const dim = (out.match(/Dimensão:\s+(\d+)/) || [])[1] || '?';
    console.log(`  Status: ${ok ? '✅ Sucesso' : '❌ Falha'}`);
    console.log(`  Dimensão do vetor: ${dim}`);
  } catch (e) {
    console.log('  ❌ Erro na execucao E2E (embedding):', e.message.split('\n')[0]);
  }
}

process.exit(fail > 0 ? 1 : 0);
