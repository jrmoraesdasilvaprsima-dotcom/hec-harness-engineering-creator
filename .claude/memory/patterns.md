# Project Patterns / Padrões do Projeto

> Patterns specific to this project that proved efficient and should be followed consistently.
> Padrões específicos deste projeto que se provaram eficientes e devem ser seguidos consistentemente.

<!--
ENTRY FORMAT / FORMATO DE ENTRADA:

## [Pattern name / Nome do padrão]
**Problem it solves / Problema que resolve:** [description]
**Implementation / Implementação:** [how to apply]
**Example / Exemplo:** [code snippet or structure]
**Where in code / Onde está no código:** [file:line or module]
-->

## Keyword-based task classification com antifragilidade

**Problem it solves / Problema que resolve:** Classificação de tarefas por keywords em português/inglês com acentos, sem falsos positivos causados por duplicatas ou substrings acidentais.

**Implementation / Implementação:**

1. **Keywords únicas:** cada string aparece uma única vez por categoria (sem duplicatas)
2. **Acentos:** adicionar variante acentuada E não acentuada da mesma palavra
3. **Substrings perigosas:** preferir keywords compostas (`'analisar dados'`) sobre palavras curtas (`'log'`) que possam dar match em substrings acidentais (`'login'`, `'logica'`)
4. **Ordem de iteração:** Object.entries() preserva ordem de inserção — em caso de empate no score, a primeira categoria vence. Organizar categorias da mais específica para a mais genérica.
5. **Testes com texto real:** usar exatamente o texto que o usuário digitaria, com acentos, maiúsculas/minúsculas reais

**Example / Exemplo:**

```javascript
// CORRETO — variantes acentuada e não acentuada, sem duplicatas
keywords: ['funcao', 'função', 'refatorar', 'implementar']

// ERRADO — duplicata de 'log' e sem variante acentuada
keywords: ['log', 'funcao', 'log']  // 'login' match 2x + 'função' não match
```

**Where in code / Onde está no código:** `lib/routing.js`, categorias `reasoning`, `code`, `creative`, `simple`, `analysis`.

## Validação estrutural com IIFE no load do módulo

**Problem it solves / Problema que resolve:** Erros silenciosos em arrays de configuração (duplicatas, ambiguidades, valores inválidos) que só aparecem em runtime, durante a execução real.

**Implementation / Implementação:**

1. Imediatamente após a definição dos dados, adicionar uma IIFE que percorre as estruturas e valida restrições conhecidas
2. Usar `console.warn` (não `throw`) para não quebrar o loading, mas tornar o problema visível
3. Manter um mapa `seen` para detectar duplicatas e conflitos entre categorias
4. A validação roda uma única vez — sem custo em runtime após o load

**Example / Exemplo:**

```javascript
const CONFIG = {
  categoryA: { keywords: ['foo', 'bar'] },
  categoryB: { keywords: ['baz', 'foo'] }  // 'foo' em ambas
};

(function validateKeywords() {
  const seen = {};
  for (const [cat, def] of Object.entries(CONFIG)) {
    for (const kw of def.keywords) {
      if (seen[kw] === cat) {
        console.warn(`⚠ Duplicate "${kw}" in "${cat}"`);
      }
      if (seen[kw] && seen[kw] !== cat) {
        console.warn(`⚠ "${kw}" in BOTH "${seen[kw]}" AND "${cat}"`);
      }
      seen[kw] = cat;
    }
  }
})();
```

**Where in code / Onde está no código:** `lib/routing.js`, linhas 47-61 (após a definição de CATEGORIES).

## Debug isolado antes de editar produção

**Problem it solves / Problema que resolve:** Testes falham sem mostrar scores internos. Ficar editando código e reexecutando a suite completa é lento e cego.

**Implementation / Implementação:**

1. Rode um script Node isolado com `node -e` que chama a função com o MESMO input do teste
2. Imprima o score detalhado por categoria (ou o estado interno relevante)
3. Identifique o desvio entre o resultado esperado e o real
4. Corrija os dados, não os testes (testes espelham o comportamento desejado)
5. Depois de corrigir os dados, ajuste os testes se o comportamento esperado mudou

**Example / Exemplo:**

```bash
# Em vez de rodar testes cegamente:
node -e "
const r = require('./lib/routing');
// Imprimir score detalhado para o mesmo input do teste
console.log(r.classifyTask('Refatorar funcao de login'));
"
```

**When to use / Quando usar:** Sempre que um teste de classificação, scoring, ou matching falhar. Antes de qualquer edição em arrays de keywords ou pesos.

**Where in code / Onde está no código:** Executado no terminal, não no código fonte.

## Correção em 3 camadas: dados → guardrails → testes

**Problem it solves / Problema que resolve:** Correções parciais que resolvem o sintoma mas deixam a causa viva.

**Implementation / Implementação:**

Sempre que um bug envolver dados configuráveis (arrays, objetos de configuração, mapeamentos):

1. **Camada 1 — Dados:** corrija a fonte (arrays de keywords, pesos, mapeamentos). Valide com `node -e` antes de prosseguir.
2. **Camada 2 — Guardrails:** adicione validação automatizada que impeça o mesmo erro no futuro (IIFE, schema validation, type check).
3. **Camada 3 — Testes:** ajuste as expectativas dos testes para refletir o comportamento corrigido. Execute a suite completa.

Cada camada só começa quando a anterior está 100%. Nunca pule a camada 2 (guardrails) — sem ela, o erro volta na próxima edição.

**Example / Exemplo:**

```
1. Dados:    ['funcao'] → ['funcao', 'função']   (adição de variante acentuada)
2. Guard:    IIFE validaKeywords() detecta duplicatas e ambiguidades
3. Testes:   "Analisar dados de performance" → 'analysis' (era 'reasoning')
```

**Where in code / Onde está no código:** Padrão de processo, documentado em `lessons.md` ("Correção em 3 camadas"). Evidência: 93 testes passando com 0 falhas.

## Ajuste de pesos por coeficiente de variação (CV)

**Problem it solves / Problema que resolve:** Decidir quais métricas (precision, cost, latency) devem ter mais ou menos peso no roteamento com base em dados reais de execução.

**Implementation / Implementação:**

1. Agrupar tarefas históricas por categoria e por modelo
2. Calcular média de cada métrica por modelo (precision, cost, latency)
3. Calcular CV (std/média) entre modelos para cada métrica
4. CV alto → modelos diferem muito → peso deve ser maior
5. CV baixo → modelos são similares → peso deve ser menor
6. Normalizar pesos para soma = 1 com clamp [0.05, 0.85]

**Example / Exemplo:**

```javascript
// Se para a categoria 'code' os dados mostram:
// - Todos os modelos têm precision similar (CV=0.05)
// - Custos variam muito (CV=0.45)
// - Latências variam moderadamente (CV=0.20)
//
// Então: weight = { precision: 0.07, cost: 0.64, latency: 0.29 }
// Custo ganha mais peso porque escolher o modelo certo reduz custo significativamente
```

**When to use / Quando usar:** Sempre que houver dados históricos suficientes (≥3 tasks com ≥2 modelos) para calibrar trade-offs entre múltiplas métricas.

**Where in code / Onde está no código:** `lib/autoadjust.js`, função `analyzeWeights()`.

## Merge de configuração externa com defaults no load do módulo

**Problem it solves / Problema que resolver:** Permitir que configurações sejam persistidas e recarregadas sem modificar o código fonte, mas mantendo defaults seguros.

**Implementation / Implementação:**

1. Definir `DEFAULT_CATEGORIES` com valores hardcoded (fonte da verdade)
2. Carregar config externa (`config/routing-weights.json`) no startup
3. Fazer merge: `CATEGORIES = defaults + external overrides` (external vence)
4. Exportar função `saveExternalWeights()` para persistir mudanças programaticamente

**Example / Exemplo:**

```javascript
const CATEGORIES = {};
const external = loadExternalWeights() || {};
for (const [slug, def] of Object.entries(DEFAULT_CATEGORIES)) {
  CATEGORIES[slug] = {
    ...def,
    weight: external[slug] || def.weight  // override se existir
  };
}
```

**When to use / Quando usar:** Qualquer módulo que precise persistir ajustes sem editar código fonte.

**Where in code / Onde está no código:** `lib/routing.js`, load time merge.

## Teste de CLI com subprocessos quotados e streams mesclados

**Problem it solves / Problema que resolve:** Testar comandos CLI com `execSync` de forma robusta quando argumentos têm espaços e mensagens de erro vão para stderr.

**Implementation / Implementação:**

1. Criar um helper `runCLI(...args)` que:
   - Quota automaticamente argumentos com espaços
   - Captura tanto stdout quanto stderr
   - Retorna `{ stdout, stderr, all, status }` (status = 0 para sucesso, non-zero para erro)
2. Para assertions de mensagens de erro, usar `all.includes()` (que mescla stdout + stderr)
3. Para assertions de formato, usar `stdout` quando o comando escrever em `console.log`

**Example / Exemplo:**

```javascript
function runCLI(...args) {
  const quoted = args.map(a => a.includes(' ') ? `"${a}"` : a).join(' ');
  const cmd = `node "${CLI_PATH}" ${quoted}`;
  try {
    const stdout = execSync(cmd, { encoding: 'utf-8', timeout: 15000 });
    return { stdout, stderr: '', all: stdout, status: 0 };
  } catch (err) {
    const stdout = err.stdout || '';
    const stderr = err.stderr || '';
    return { stdout, stderr, all: stdout + stderr, status: err.status };
  }
}

// Uso:
const { stdout, status } = runCLI('run', 'Refatorar funcao', '--dry-run');
assert.ok(stdout.includes('Score:'));

const { all, status } = runCLI('run');  // sem args → erro
assert.ok(all.includes('Uso:'));
```

**When to use / Quando usar:** Sempre que criar testes para um CLI que aceita argumentos com espaços e/ou usa `console.error()`.

**Where in code / Onde está no código:** `test/cli.test.js`, helper `runCLI()`.

## Protocolo de 3 camadas para forçar questionamento antes de ação irreversível

**Problem it solves / Problema que resolve:** Ações irreversíveis (criar pastas, renomear arquivos, publicar no GitHub) executadas sem perguntar custam caro para reverter. Em Windows + OneDrive especialmente (ver `lessons.md > Renomear pasta sob OneDrive exige esvaziar primeiro`).

**Implementation / Implementação:**

Quando uma ação é irreversível e tem múltiplas interpretações possíveis, implemente **3 camadas redundantes** que tornam impossível pular o questionamento:

1. **Regra em `MEMORY.md`** (sempre carregada em toda sessão): afirmação curta e absoluta ("é OBRIGATÓRIO fazer X antes de Y")
2. **Skill dedicada** com `disable-model-invocation: true` (só usuário invoca) + question tool no body com perguntas fixas e ordem fixa
3. **Agente executor** cujo system prompt começa com "RECUSE se as respostas não estiverem presentes" e termina com os passos numerados

**Por que 3 camadas?**
- **Camada 1** (MEMORY) garante que o orquestrador SEMPRE sabe da regra
- **Camada 2** (skill) garante que o usuário tem um ponto de entrada claro e estruturado
- **Camada 3** (agente) garante que mesmo se a skill for pulada, o executor recusa

Cada camada individualmente seria contornável. As 3 juntas criam **redundância de defesa em profundidade**.

**Example / Exemplo:**

Aplicado em `.claude/specs/forge-protocol.md`:
- MEMORY: "PROTOCOLO DE FORJA: antes de criar uma nova harness, é OBRIGATÓRIO usar `/create-harness`"
- Skill: `/create-harness` com 7 perguntas via question tool
- Agente: `harness-forge` recusa sem as 7 respostas

**When to use / Quando usar:** Qualquer workflow de criação que seja irreversível e tenha mais de 2 interpretações possíveis (tipo, local, escopo, nomenclatura).

**Where in code / Onde está no código:** `.claude/specs/forge-protocol.md` (spec), `.claude/skills/create-harness/SKILL.md` (skill), `.claude/agents/harness-forge.md` (agente), `.claude/memory/MEMORY.md` (regra).

## Triangulação pesquisador + executor + validador para mudanças críticas

**Problem it solves / Problema que resolve:** Agentes únicos alucinam em ~20% das mudanças não-triviais. Anthropic Research mostra que time multi-agente (pesquisador + executor + validador) alcança +90,2% de qualidade vs agente único.

**Implementation / Implementação:**

Para qualquer mudança que afete código de produção:

1. **`/deep-research`** (Haiku, read-only, worktree) — mapeia a área, retorna resumo com `file:line`
2. **`/safe-edit`** (Sonnet, write, repo principal) — implementa o mínimo, segue TDD
3. **`/test-cycle`** (Haiku, read-only, worktree) — valida adversarialmente: spec, testes, lessons, decisions

Cada passo tem um **output esperado** definido ANTES de invocá-lo. Se não consegue descrever o output, o passo não deve ser dado.

**Por que Haiku para pesquisador e validador?**
- Pesquisador: precisa de velocidade e custo baixo; Haiku lê tão bem quanto Sonnet para tarefas mecânicas
- Validador: precisa ser "cego" e adversarial; Haiku tem menos viés de "confirmar o que o executor produziu" porque foi treinado para ser literal

**Por que Sonnet para executor?**
- Implementação exige raciocínio, edge cases, e synthesis — onde Sonnet brilha
- Custo é justificado: aqui é onde a qualidade mais importa

**Example / Exemplo:**

```
Tarefa: "Adicione validação de e-mail no form de cadastro"
1. /deep-research "Onde está o form de cadastro? Como a validação atual funciona?"
   → retorna: src/forms/cadastro.ts:42, src/validators/index.ts:18
2. /safe-edit "Adicione validação de e-mail em src/forms/cadastro.ts:42, mantendo o padrão de src/validators/index.ts"
   → retorna: 2 arquivos modificados, testes passando
3. /test-cycle "Valide a mudança do e-mail"
   → retorna: PASS, 8/8 checks ok, 1 nit (typo em mensagem)
```

**When to use / Quando usar:** Toda mudança que (a) afeta produção, (b) tem mais de 1 arquivo, (c) tem critérios de aceite verificáveis. Para mudanças triviais (1 linha, sem teste), o overhead da triangulação > benefício.

**Where in code / Onde está no código:** `.claude/skills/deep-research/`, `.claude/skills/safe-edit/`, `.claude/skills/test-cycle/`.

## Distribuição de técnicas de raciocínio entre agentes

**Problem it solves / Problema que resolve:** Decidir qual técnica de raciocínio (CoT, S2A, RAG leve, ToT-5, Self-Consistency, RSIP) usar em qual agente, sem gastar tokens desnecessariamente.

**Implementation / Implementação:**

| Técnica | Onde usar | Por que |
|---------|-----------|---------|
| **CoT** (Chain of Thought) | Em todo agente com passo-a-passo explícito (executor, validador, arquivista) | Guia o raciocínio sem precisar de "pense passo a passo" explícito — é o próprio protocolo do agente |
| **S2A** (System 2 Attention, filtro de input) | **Todo** agente, antes do primeiro `Read` | Economia mais barata que existe: ignorar ruído antes de gastar tokens lendo. Cada agente filtra diferente: planner filtra escopo, executor filtra só a mudança, validador filtra só o que testar |
| **RAG leve** (Grep+Glob, sem vector store) | **Todo** agente, substituindo `Read` inteiro | O custo de 3-5 Grep+Glob é ~10% de um Read de arquivo grande. Só ler o arquivo inteiro quando as greps mostrarem que é relevante |
| **ToT-5** (Tree-of-Thoughts, 5 abordagens) | **Só** planner, na fase de design | Único lugar onde o custo de gerar 5 alternativas compensa. Em executor, geraria 5 implementações da mesma coisa — desperdício |
| **Self-Consistency** (3 execuções independentes) | **Só** validador, para validações críticas | Único lugar onde o custo de 3x compensa (gate de qualidade). Nos outros, o custo adicional > benefício |
| **RSIP** (Recursive Self-Improvement via iteração) | executor (fix loop) + validador (re-validate loop) + harness-forge (self-check) | Iteração controlada com limite (max 3) evita loops infinitos. Cada iteração é triggerada pelo gate anterior, não automática |

**Exemplo de fluxo completo (triangulação com técnicas):**

```
1. [planner] S2A → filtra pedido do usuário → ToT-5 → 5 designs → pruna → melhor design
2. [researcher] S2A → filtra diretórios irrelevantes → RAG leve → Grep+Glob → retorna file:line
3. [executor] S2A → extrai só o escopo → RAG leve → Grep+Glob → implementa → testa
4. [validador] S2A → filtra só checks relevantes → Self-Consistency 3x → 3 vereditos → maioria
   ├─ PASS → [arquivista] S2A → filtra ruído → RAG leve → escreve 1 frase
   └─ FAIL → [executor] RSIP → fixa só o flagado → [validador] RSIP → re-valida
```

**Custo médio por técnica (ordem de magnitude):**

| Técnica | Tokens extra | Quando compensa |
|---------|-------------|-----------------|
| S2A | ~50 (1 linha mental) | Sempre — custo próximo de zero |
| RAG leve | ~200-500 (Grep calls) | Sempre que evitaria Read de arquivo > 100 linhas |
| CoT (protocolo) | 0 (já é o formato do prompt) | Sempre — custo zero (embutido no agente) |
| ToT-5 | ~2000 (5 designs + avaliação) | Só quando design não é óbvio |
| Self-Consistency 3x | ~3x o custo da validação | Só gate adversarial de produção |
| RSIP | 1-3 iterações × custo da operação | Só quando gate anterior retorna FAIL |

**When to use / Quando usar:** Sempre que criar um novo agente ou skill. Usar a tabela de distribuição como template.

**Where in code / Onde está no código:** `.claude/agents/planner.md`, `code-reviewer.md`, `researcher.md`, `executor.md`, `validador.md`, `arquivista.md`, `harness-forge.md` — cada um implementa seu subconjunto.

## Heurística defensiva de gatilhos por % de contexto

**Problem it solves / Problema que resolve:** O `used_percentage` mostrado no statusline do Claude Code **subestima em até 48 pontos percentuais** o uso real (não conta system prompt, tools, MCP, output tokens). Confiar cegamente no número leva a compactações tardias e perda de contexto.

**Implementation / Implementação:**

Tabela defensiva (statusline → uso real estimado → ação):

| Statusline | Real estimado | Ação |
|------------|---------------|------|
| < 30% | < 50% | Trabalhar direto |
| 30-50% | 50-70% | Trabalho direto para tarefas pequenas; considerar `/deep-research` para varreduras |
| 50-70% | 70-85% | **Delegar leituras grandes** via `/deep-research`. Não fazer `Read`/`Grep` em massa |
| 70-85% | 85-95% | **Skills com `context: fork` obrigatórias** para qualquer operação verbose |
| 85-95% | 95-100% | `/compact` iminente. Rodar `/cost-report` antes. Considerar nova sessão |
| > 95% | > 100% | `/compact` automático disparado |

**Limite rígido:** 3-5 sub-agentes em paralelo (regra Anthropic Agent Teams). Mais que isso, overhead de coordenação > ganho.

**When to use / Quando usar:** Em toda sessão longa, antes de cada operação que vai gerar saída grande (Read, Grep, Bash com output verboso).

**Where in code / Onde está no código:** `.claude/skills/trigger-guide/SKILL.md` (skill acionável), `.claude/memory/patterns.md` (fonte da verdade).
