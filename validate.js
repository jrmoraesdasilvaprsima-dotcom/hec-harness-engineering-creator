#!/usr/bin/env node
/**
 * HEC Validação — golden set de classificação + teste end-to-end opcional.
 *
 * Uso:
 *   node validate.js                      # só classificação (dry-run, 5 categorias)
 *   node validate.js --e2e                # + 1 execução real via executor (HEC_EXECUTOR_URL)
 *
 * Env:
 *   HEC_EXECUTOR_URL      — executor (padrão http://127.0.0.1:8317/v1)
 *   HEC_EXECUTOR_API_KEY  — chave Bearer opcional
 */
const { execSync } = require('child_process');
const routing = require('./lib/routing');

const GOLDEN = [
  { expected: 'reasoning', task: 'calcular a integral definida e provar o teorema de pitagoras' },
  { expected: 'code',      task: 'implementar uma funcao rest api para autenticacao de usuarios' },
  { expected: 'creative',  task: 'escrever um texto criativo para uma landing page de marketing' },
  { expected: 'simple',    task: 'formatar e converter uma lista de nomes para ordenar' },
  { expected: 'analysis',  task: 'analisar os logs extensos de um relatorio e auditar os dados' },
];

let pass = 0;
let fail = 0;
console.log('\n🧪 VALIDACAO HEC — Classificacao (golden set)');
console.log('═══════════════════════════════════════════════');
for (const g of GOLDEN) {
  const got = routing.classifyTask(g.task);
  const ok = got === g.expected;
  if (ok) pass++; else fail++;
  console.log(`  ${ok ? '✅' : '❌'} esperado=${g.expected.padEnd(10)} obtido=${got.padEnd(10)} | ${g.task}`);
}
console.log('═══════════════════════════════════════════════');
console.log(`  Resultado: ${pass}/${GOLDEN.length} acertos`);

if (process.argv.includes('--e2e')) {
  console.log('\n🚀 VALIDACAO E2E — execucao real');
  console.log('═══════════════════════════════════════════════');
  try {
    // Sem --model: valida a ALOCAÇÃO AUTOMÁTICA (combo quando HEC_USE_COMBOS=1,
    // ou o catálogo fixo caso contrário).
    const out = execSync('node cli.js run "calcular a derivada de f(x)=x^2"', {
      encoding: 'utf-8', timeout: 90000,
      env: { ...process.env }
    });
    const ok = /Status:\s+✅ Sucesso/.test(out);
    const resp = (out.match(/Resposta \(preview\):\s*\n?\s*([^\n]+)/) || [])[1] || '';
    console.log(`  Status: ${ok ? '✅ Sucesso' : '❌ Falha'}`);
    if (resp) console.log(`  Resposta: ${resp.trim()}`);
  } catch (e) {
    console.log('  ❌ Erro na execucao E2E:', e.message.split('\n')[0]);
  }
}

process.exit(fail > 0 ? 1 : 0);
