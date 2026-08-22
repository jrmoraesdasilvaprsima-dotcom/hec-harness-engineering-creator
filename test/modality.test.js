/**
 * Tests for lib/modality.js
 * Tests modality classification (Fase 1 — multi-modalidade).
 */
const { describe, it } = require('node:test');
const assert = require('node:assert');

const modality = require('../lib/modality');

describe('modality.js — classifyModality()', () => {
  const GOLDEN = [
    { desc: 'calcular a derivada de f(x)=x^2', expected: 'chat' },
    { desc: 'implementar uma funcao rest api', expected: 'chat' },
    { desc: 'gerar uma imagem de um gato aquarela', expected: 'image' },
    { desc: 'criar um desenho de um dragão', expected: 'image' },
    { desc: 'gerar um video de um por do sol', expected: 'video' },
    { desc: 'transformar texto em voz', expected: 'tts' },
    { desc: 'transformar em voz: olá mundo', expected: 'tts' },
    { desc: 'narrar este texto em voz alta', expected: 'tts' },
    { desc: 'transcrever o audio da gravacao', expected: 'stt' },
    { desc: 'converter audio em texto para legenda', expected: 'stt' },
    { desc: 'vetorizar este documento para busca semantica', expected: 'embedding' },
    { desc: 'gerar embedding deste texto para RAG', expected: 'embedding' },
    { desc: 'buscar na web sobre o novo modelo', expected: 'web-search' },
    { desc: 'pesquisar na internet sobre fisica quantica', expected: 'web-search' },
    { desc: 'extrair o conteudo dessa url', expected: 'web-fetch' },
    { desc: 'ler a pagina e trazer o texto', expected: 'web-fetch' },
  ];

  it('should classify the golden set correctly', () => {
    let pass = 0;
    for (const g of GOLDEN) {
      const got = modality.classifyModality(g.desc).modality;
      assert.strictEqual(got, g.expected, `"${g.desc}" → esperado ${g.expected}, obtido ${got}`);
      pass++;
    }
    assert.strictEqual(pass, GOLDEN.length);
  });

  it('should default to chat for unknown/ambiguous text', () => {
    assert.strictEqual(modality.classifyModality('qualquer pergunta normal').modality, 'chat');
    assert.strictEqual(modality.classifyModality('').modality, 'chat');
  });

  it('should return endpoint and label for each modality', () => {
    const m = modality.classifyModality('gerar uma imagem de teste');
    assert.strictEqual(m.modality, 'image');
    assert.strictEqual(m.endpoint, '/images/generations');
    assert.ok(m.label.length > 0);
  });

  it('isChat() should identify chat modality', () => {
    assert.strictEqual(modality.isChat('chat'), true);
    assert.strictEqual(modality.isChat('image'), false);
  });

  it('getModalityDefinitions() should list all 8 modalities', () => {
    const defs = modality.getModalityDefinitions();
    assert.strictEqual(defs.length, 8);
    const names = defs.map(d => d.modality);
    ['chat', 'image', 'video', 'tts', 'stt', 'embedding', 'web-search', 'web-fetch'].forEach(n => {
      assert.ok(names.includes(n), `missing modality ${n}`);
    });
  });
});
