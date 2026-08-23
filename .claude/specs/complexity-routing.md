# Spec: complexity-routing

**Status:** `done`
**Slug:** `hec-harness-engineering-creator::complexity-routing`
**Sprint:** backlog
**Created / Criado em:** 2026-08-23
**Last updated / Última atualização:** 2026-08-23

---

## Objective / Objetivo

Adicionar a dimensão **complexidade** (`low` | `high`) ao roteamento do HEC, para que
tarefas da **mesma categoria** sejam encaminhadas a modelos de tier diferente — "resumir
doc → barato/rápido; analisar contrato/algoritmo complexo → caro/poderoso" — exatamente o
"roteamento estático por complexidade" que a especialista do vídeo de AI Gateway descreve.

## Technical context / Contexto técnico

O HEC hoje classifica em duas dimensões, mas nenhuma captura complexidade **dentro** de uma
categoria:

| Dimensão | Módulo | O que resolve |
|---|---|---|
| Modalidade (8) | `lib/modality.js#classifyModality` | chat vs image vs tts… (endpoint certo) |
| Categoria (5) | `lib/routing.js#classifyTask` | reasoning vs code vs creative… (tipo de tarefa) |

**O gap:** `classifyTask` devolve "code" tanto para "criar função que soma dois números"
(boilerplate) quanto para "refatorar a arquitetura de microsserviços para suportar
concorrência" (complexo). O combo `code` é um `fallback` — só sobe de tier quando o modelo
anterior **falha**, nunca quando a tarefa **é** complexa. A especialista separa esses dois
eixos: *disponibilidade* (fallback) ≠ *complexidade* (tier proativo).

Hoje a única captura parcial é indireta: "algoritmo"/"complexo" estão nas keywords de
`reasoning`, mas isso puxa a tarefa para outra categoria inteira, não resolve a granularidade
dentro de `code`/`creative`/`analysis`.

## Out of scope / Fora do escopo

- **3 níveis de complexidade** (low/medium/high). Esta spec usa **2 níveis** (low/high) com
  score contínuo + threshold. Medium é extensão futura (mudar enum + criar combo `-medium`).
- **Reclassificar a categoria** por complexidade (não mover `code`→`reasoning`).
- **Alterar** `classifyModality` (modalidade) ou o fallback G1/G8.
- Combos `-low`/`-high` para **todas** as 5 categorias de uma vez — piloto em `code`,
  mecanismo genérico para o resto.

## Technical decisions / Decisões técnicas

- **[Nova dimensão `complexity` binária com score contínuo]** — `classifyComplexity()` retorna
  `{ level: 'low'|'high', score: number, signals: {...} }`. *Alternativas descartadas:* 3
  níveis (mais combos, mais superfície de teste, sem ganho imediato); classificação por LLM
  como caminho único (caro/latência). *Por quê:* binário + threshold é determinístico,
  testável, e coerente com o classificador de keyword já existente no HEC.
- **[Sinais = keywords + heurística de tamanho]** — combina (a) keyword lists PT/EN de alta e
  baixa complexidade com (b) heurísticas de tamanho/estrutura (nº de palavras, nº de requisitos
  separados por vírgula/"e", conectores de sequência). *Alternativas:* só keywords (frágil a
  reformulação). *Por quê:* keywords sozinhas já falharam antes (lição "dragão"→"rag"); o
  tamanho adiciona sinal ortogonal e barato.
- **[Complexidade resolve o combo no modo `useCombos`]** — `CATEGORY_COMBOS` vira mapa
  bidimensional `{ code: { low:'code-low', high:'code-high' }, ... }`. O HEC manda
  `model: 'code-low'` ou `'code-high'`; o 9router resolve o fallback interno de cada combo.
  *Alternativas:* um combo só com ordem dinâmica (o 9router não expõe reordenação por request
  de forma limpa). *Por quê:* mantém a divisão "HEC pensa (tier), gateway executa (fallback)".
- **[Complexidade ajusta `weight` no modo score]** — sem combo, high→`{precision:+0.3,
  cost:-0.2, latency:-0.1}` e low→`{precision:-0.2, cost:+0.2, latency:+0.2}` (deltas somados e
  normalizados). *Alternativas:* filtrar candidatos por `reasoning===true` em high (binário
  demais). *Por quê:* rebalancear peso mantém o ranking suave e preserva o histórico de
  `metrics`.
- **[Integração com G4 (semântico)]** — `lib/semantic.js#classifySemantic` passa a retornar
  também `complexity` no payload JSON; quando a confiança do keyword é <1, o semântico decide
  categoria **e** complexidade. *Por quê:* reusa o gatilho de baixa confiança já existente,
  sem nova chamada de rede.
- **[Observabilidade]** — `metrics.record` ganha o campo `complexity`; FinOps (G6) pode
  agregar custo por nível via `feature: 'complexity:high'` sem novo bucket.

## Dependencies / Dependências

- **Depends on / Depende de:** `ai-model-routing` (skill — mapeamento de combos e lições de
  keyword); G1 fallback (já feito); G4 roteamento semântico (já feito); 9router combos via
  `POST /api/combos` (já documentado).
- **Blocks / Bloqueia:** nothing / nada.

---

## Pré-requisito: combos do 9router limpos (só modelos pagos/free funcionais)

> **Concluído em 2026-08-23.** Antes de criar os combos `-low`/`-high`, os combos existentes
> foram saneados para conter **apenas modelos que respondem de verdade** (probe real, HTTP 200).

**Mapa final de modelos funcionais (16 — pagos + free), probe sequencial confirmado:**

| Provider | Modelos OK | Tipo |
|---|---|---|
| `kr/*` (Kiro) | `claude-sonnet-4.5`, `claude-haiku-4.5`, `deepseek-3.2`, `qwen3-coder-next`, `glm-5` | pago (OAuth) |
| `ag/*` (Antigravity) | `gemini-3-flash`, `claude-opus-4-6-thinking`, `claude-sonnet-4-6` | pago (OAuth) |
| `cx/*` (Codex/ChatGPT Plus) | `gpt-5.5`, `gpt-5.4`, `gpt-5.4-mini`, `gpt-5.6-sol`, `gpt-5.6-terra`, `gpt-5.6-luna` | pago (ChatGPT Plus `prsima50@gmail.com`) |
| `kc/*` (Kilo) | `cohere/north-mini-code:free`, `tencent/hy3:free` | **free** |

**Falham (excluídos):** `kr/qwen3-coder-next-thinking` (400 "Improperly formed request"),
`cx/gpt-5.3-codex-spark` (400 "not supported with ChatGPT account").

**Combos saneados (via `PUT /api/combos/<id>`):**
- `dia-a-dia`: 151 → **16 modelos** (era um catch-all com `gemini/*`, `gc/*`, `ds/*`, `qd/*`,
  `groq/*` etc. — a maioria dava 401/402/403/429).
- `reasoning`, `code`, `creative`, `simple`, `analysis`: já estavam limpos (só modelos da
  lista OK acima) — sem mudança.

**Pitfall de operação:** probe de disponibilidade com `ThreadPoolExecutor(16)` derrubou o
9router (health 000, travado). **Sempre** fazer probe **sequencial** (1 por vez, timeout 20s),
nunca em paralelo — o gateway é single-thread e filas de 219 requests o travam. Reiniciar:
`taskkill /PID <pid> /F` + `9router` (health volta em ~20-40s de boot).

---

## Relevant files / Arquivos relevantes

**Criar:**
- `lib/complexity.js` — `classifyComplexity(description)` + listas de sinais + heurística.
- `test/complexity.test.js` — golden set + casos de borda.

**Modificar:**
- `lib/routing.js` — `CATEGORY_COMBOS` bidimensional; `selectModel()` lê complexidade; ajuste
  de `weight` no modo score; exportar `classifyComplexity`.
- `lib/semantic.js` — `classifySemantic` retorna `complexity` também.
- `cli.js` — chamar `classifyComplexity` no `cmdRun`; flag `--complexity low|high`; env
  `HEC_COMPLEXITY` (força default) e `HEC_COMPLEXITY_THRESHOLD`; comando `complexity "<desc>"`
  (dry-run); campo `complexity` no `metrics.record`.
- `validate.js` — golden set de complexidade (10 casos) + saída agregada.
- `.claude/specs/INDEX.md` — registrar a spec.

**Combos a criar no 9router (via `POST /api/combos`, auth de sessão):**
- `code-low`  → `["kr/qwen3-coder-next","kc/cohere/north-mini-code:free","kr/claude-haiku-4.5"]`
- `code-high` → `["ag/claude-sonnet-4-6","cx/gpt-5.5","ag/claude-opus-4-6-thinking"]`

## Acceptance criteria / Critérios de aceite

1. `classifyComplexity("criar uma função que soma dois números")` → `level:'low'`.
2. `classifyComplexity("refatorar a arquitetura de microsserviços para concorrência e
   consistência transacional")` → `level:'high'`.
3. Modo combo (`HEC_USE_COMBOS=1`): `run "função simples..."` resolve `code-low`; `run
   "refatorar arquitetura..."` resolve `code-high` (validar `model` retornado pelo gateway).
4. Modo score (sem combo): peso `precision` é maior para high do que para low, na mesma categoria.
5. `--complexity high` força o nível ignorando a classificação.
6. `HEC_COMPLEXITY=low` força default global quando a flag não é passada.
7. `classifySemantic` retorna `complexity` quando o gateway responde o JSON.
8. `metrics.record` persiste `complexity`; `getSummary` não quebra.
9. `node cli.js complexity "..."` imprime `{level, score, signals}` sem executar.
10. `npm run test` verde (≥128 + novos testes) e `node validate.js` cobre o novo golden set.
11. Combos `code-low` e `code-high` existem no 9router (`GET /api/combos`).

## Tasks / Tarefas

- [x] T1 — Criar `lib/complexity.js` (listas de sinais PT/EN + heurística de tamanho + `classifyComplexity` binário com score).
- [x] T2 — Escrever `test/complexity.test.js` (RED: golden set 12 casos + bordas).
- [x] T3 — `routing.js`: `CATEGORY_COMBOS` bidimensional + `selectModel` lê complexidade + ajuste de `weight` no score mode (GREEN).
- [x] T4 — `cli.js`: integrar no `cmdRun`, flag `--complexity`, env `HEC_COMPLEXITY`/`HEC_COMPLEXITY_THRESHOLD`, comando `complexity`, campo no `metrics.record`.
- [x] T5 — `semantic.js`: retornar `complexity` no payload de classificação.
- [x] T6 — `validate.js`: golden set de complexidade (10 casos).
- [x] T7 — Criar combos `code-low`/`code-high` no 9router.
- [x] T8 — Testes escritos e passando (`npm run test` 140/140 + `node validate.js` 23/23).
- [x] T9 — Atualizar `INDEX.md` + skill `ai-model-routing` (seção complexidade).
- [x] T10 — Commit + push (Conventional Commits, `db1c682`).

---

## How to resume / Como retomar este trabalho

**Current state / Estado atual:** T1–T8 concluídos. `lib/complexity.js` pronto (12 testes verdes);
`routing.js` com `CATEGORY_COMBOS` bidimensional + `resolveComplexity` + delta de peso; `cli.js`
com `--complexity`, env `HEC_COMPLEXITY`, comando `complexity`, campo `complexity` no record;
`semantic.js` retorna `complexity`; `validate.js` com golden set 10/10; combos `code-low`/
`code-high` criados no 9router. Suíte 140/140, validate 23/23, E2E validado (code-low vs code-high).

**Next step / Próximo passo:** T9 (atualizar `INDEX.md` + skill `ai-model-routing`) e T10
(commit + push Conventional Commits).

**Blockers / Bloqueadores:** none / nenhum.

---

## Verification / Verificação

Preencher ao concluir: `npm run test` (esperado ≥138), `node validate.js` (categoria 5/5 +
modalidade 8/8 + complexidade 10/10), E2E `HEC_USE_COMBOS=1 node cli.js run "..."` mostrando
`code-low` vs `code-high` no campo `model` do gateway.

## Implementation notes / Notas de implementação

### Sinais de ALTA complexidade (keywords PT/EN — revisar contra lição de keyword ambígua)
```
complexo, complexa, complexidade, complex
arquitetura, architecture, architectural
refatorar, refatoração, refactor, refactoring
migrar, migração, migrate, migration
otimizar, otimização, optimize, optimization, performance, desempenho, perf
escalar, escala, escalabilidade, scale, scalable, scaling
concorrência, concorrencia, concurrency, thread, threads, async, assíncrono, race condition, deadlock
distribuído, distribuido, distributed, microsserviços, microsservicos, microservices, kafka, rabbitmq, redis, fila, queue, pub/sub
debug, debugar, debugging, bug, bugs, memory leak, vazamento de memória
segurança, seguranca, security, auth, autenticação, autenticacao, autorização, autorizacao, criptografia, encryption, oauth, jwt, token
transação, transacao, transaction, atomicidade, atomicity, consistência, consistencia, eventual, ACID
do zero, from scratch, produção, producao, production, production-ready, crítico, critico, mission-critical
legado, legacy, código legado, monólito, monolito
big-o, complexidade algorítmica, estrutura de dados, data structure, grafo, graph, árvore, arvore
múltiplos arquivos, vários arquivos, multiplas classes, múltiplas classes, integração, integracao, integration, pipeline, ci/cd
schema, banco de dados, database, query complexa, índice, indice, replicação, replicacao, sharding
```

### Sinais de BAIXA complexidade (keywords PT/EN)
```
simples, simple, simplesmente, básico, basico, basic
rápido, rapido, quick, fast
pequeno, pequena, small, tiny, curto
uma função, uma funcao, um script, um endpoint, uma classe, uma rota, uma tela
formatar, format, renomear, rename, comentar, comment, indentar, indent
hello world, exemplo, example, sample, snippet, template
uma linha, one line, one-liner, trivial
```

### Heurística de tamanho/estrutura (não-keyword)
- `wordCount < 15` → −1 (tende a low)
- `wordCount > 60` → +1 (tende a high)
- nº de requisitos (split por `,` `;` ` e ` ` também `) > 4 → +1
- presença de conectores de sequência (`depois`, `em seguida`, `também`, `além disso`,
  `além de`, `and also`, `then`) → +1 (multi-passo)
- (nenhum sinal de nenhum lado e `wordCount` mediano) → default `low` (barato, seguro)

### Score e threshold
```
score = (#high_hits) − (#low_hits) + tamanho_heurística
level = score > threshold ? 'high' : 'low'     // HEC_COMPLEXITY_THRESHOLD default 0
```

### Combos no 9router (validar disponibilidade antes — modelos já testados OK)
```
code-low  = [kr/qwen3-coder-next, kc/cohere/north-mini-code:free, kr/claude-haiku-4.5]
code-high = [ag/claude-sonnet-4-6, cx/gpt-5.5, ag/claude-opus-4-6-thinking]
```

### Pitfalls esperados (lições já anotadas no skill `ai-model-routing`)
- **Keyword ambígua/curta:** nunca usar `rag`/`vector`/`embed` soltos (lição "dragão"→"rag").
  Aqui: não usar `graph` solto? (não é substring de palavra comum em PT; ok) — revisar cada
  keyword por colisão de substring antes de commitar.
- **Acentos:** sempre incluir variante sem acento (lição "Acento em string").
- **`--complexity` vs env vs classificação:** precedência = flag > env > classificador (igual
  ao padrão de `--model`/`HEC_*` já usado).
- **Não quebrar `getFallbackChain`:** a cadeia deve continuar montando sobre o combo já
  resolvido pela complexidade.
- **Combo novo tem lag no `/v1/models`:** validar via `GET /api/combos`, não `/v1/models`
  (lição já anotada); o combo funciona imediatamente via `model:"code-low"`.
