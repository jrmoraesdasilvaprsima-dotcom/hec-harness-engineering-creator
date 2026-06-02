# Lessons Learned / Lições Aprendidas

> Check BEFORE any technical decision. Update when discovering something relevant.
> Consulte ANTES de qualquer decisão técnica. Atualize ao descobrir algo relevante.

<!--
ENTRY FORMAT / FORMATO DE ENTRADA:

### [Lesson name / Nome da lição] — YYYY-MM-DD
**Context / Contexto:** where and why it happened
**Solution / Solução:** what was done / what works
**Why it works / Por que funciona:** reasoning
**Reusable / Reutilizável:** yes / no — when
-->

## What worked / O que funcionou

### Validação automática de integridade via IIFE — 2026-06-02

**Context / Contexto:** `lib/routing.js`. Três bugs diferentes (keyword duplicado, acento sem normalização, categoria errada) causavam falhas silenciosas na classificação de tarefas.

**Solution / Solução:** Adicionar uma IIFE (Immediately Invoked Function Expression) que valida os arrays de keywords no momento do `require()`, antes de qualquer execução. Ela detecta:
- Duplicatas dentro da mesma categoria
- Mesma keyword em categorias diferentes (classificação ambígua)

A validação roda uma única vez, quando o módulo é carregado, e emite `console.warn` imediato — sem esperar o bug aparecer em produção.

**Why it works / Por que funciona:** Erros estruturais (duplicatas, ambiguidades) são capturados em load time, não em runtime. Se alguém editar o arquivo no futuro e introduzir uma duplicata, o warning aparece na hora.

**Reusable / Reutilizável:** Sim — aplicar em qualquer módulo que tenha arrays de configuração/mapeamento que precisam ser íntegros. Padrão: `(function validate() { ... })()` imediatamente após a definição dos dados.

### Debug isolado antes de editar produção — 2026-06-02

**Context / Contexto:** Três testes de routing falhando com `'analysis' !== 'code'`, `'analysis' !== 'creative'` e `'reasoning' !== 'analysis'`. A mensagem de erro não mostrava o score interno, só o resultado final.

**Solution / Solução:** Em vez de editar o código e os testes no escuro, rodei um script Node isolado (`node -e "..."`) que chamava `classifyTask()` com o mesmos inputs dos testes e imprimia o score detalhado de cada categoria (keyword por keyword). Isso revelou instantaneamente:
- Duplicata de `'log'` gerando score 2
- `'login'` matcheando `'log'`
- Acento `ç` quebrando o match
- `'analisar'` na categoria errada

**Why it works / Por que funciona:** Dados concretos (scores, matches individuais) substituem suposições. O debug isolado mostra exatamente o que o algoritmo está fazendo, sem interferência de outros módulos ou estado compartilhado entre testes.

**Reusable / Reutilizável:** Sim — sempre que um teste de classificação falhar: rode `node -e` com o mesmo input e um loop que imprime score + matches de cada categoria.

### Correção em 3 camadas (dados → código → testes) — 2026-06-02

**Context / Contexto:** Três bugs interligados nos mesmos arrays de keywords.

**Solution / Solução:** Seguir a ordem descendente de dependência:
1. **Dados:** corrigir os arrays de keywords (remover duplicatas, adicionar acentos, mover `'analisar'`)
2. **Guarda:** adicionar validação IIFE para detectar regressões futuras
3. **Testes:** ajustar expectativas para refletir o comportamento correto

Cada camada foi validada antes de passar para a próxima: dados corrigidos → `node -e` confirmou classificações corretas → IIFE adicionada e verificada sem warnings → testes ajustados e executados com 0 falhas.

**Why it works / Por que funciona:** Se os dados estiverem errados, código e testes não adiantam. Se o código não tiver guardrails, o erro volta. Se os testes não espelharem a realidade, a suite passa mas o software quebra.

**Reusable / Reutilizável:** Sim — protocolo universal para debug de bugs em dados configuráveis: ① dados → ② validação → ③ testes.

## What did NOT work — do not repeat / O que NÃO funcionou — não repita

<!--
FORMAT / FORMATO:

### [Error name / Nome do erro] — YYYY-MM-DD
**Context / Contexto:** where it happened
**Problem / Problema:** what went wrong and why
**Correct solution / Solução correta:** what should have been done
**NEVER REPEAT / NUNCA REPITA:** direct and unambiguous instruction
-->

### Keyword duplicado em array — 2026-06-02

**Context / Contexto:** `lib/routing.js`, categoria `analysis`, keyword `'log'` aparecia 2x no array.

**Problem / Problema:** Ao classificar `"Refatorar função de login"`, a palavra `"login"` continha `"log"`, que matcheava 2x (duplicata), dando score 2 para analysis vs score 1 para code (apenas `"refatorar"`). Análise vencia injustamente.

**Correct solution / Solução correta:** Remover duplicatas do array de keywords. Cada keyword deve aparecer uma única vez.

**NEVER REPEAT / NUNCA REPITA:** Nunca duplicar keywords no mesmo array. Cada keyword deve ser única dentro da categoria.

### Acento em string sem normalização — 2026-06-02

**Context / Contexto:** `lib/routing.js` e `test/routing.test.js`. Keyword `'funcao'` (sem acento) versus texto do teste `"Refatorar função de login"` (com ç e acento em "função").

**Problem / Problema:** `"função".includes("funcao")` retorna `false` porque os caracteres ç/ã são diferentes de c/a. O teste esperava classificação como `code`, mas a keyword não matcheava.

**Correct solution / Solução correta:** Adicionar ambas as variantes (com e sem acento) ao array de keywords, ou normalizar o texto antes de comparar via `lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '')`.

**NEVER REPEAT / NUNCA REPITA:** Sempre incluir variantes acentuadas E não acentuadas nos arrays de keywords, ou normalizar o input removendo acentos antes de matchear.

### Argumentos com espaço quebram subprocess — 2026-06-02

**Context / Contexto:** `test/cli.test.js`. O helper `runCLI()` construía o comando com `args.join(' ')`, e descrições multi-palavra como `"Refatorar funcao de login"` viravam 4 argumentos separados no subprocesso.

**Problem / Problema:** `runCLI('run', 'Refatorar funcao de login', '--dry-run')` produzia:
```
node cli.js run Refatorar funcao de login --dry-run
```
A CLI recebia `description = 'Refatorar'` (só a primeira palavra). O teste verificava `stdout.includes('Refatorar funcao de login')` e falhava porque o output só tinha `"Refatorar"`.

**Correct solution / Solução correta:** Quotes automáticas via helper:
```javascript
const quoted = args.map(a => a.includes(' ') ? `"${a}"` : a).join(' ');
```

**NEVER REPEAT / NUNCA REPITA:** Todo helper de subprocesso deve quotar automaticamente argumentos com espaços. Nunca passar `args.join(' ')` diretamente.

### Erro do CLI vai para stderr, não stdout — 2026-06-02

**Context / Contexto:** `test/cli.test.js`. Testes de error handling (missing args) verificavam `console.error()`, que escreve em stderr. O helper `runCLI()` capturava só `err.stdout`.

**Problem / Problema:** Assertions como `stdout.includes('Uso:')` falhavam porque a mensagem de erro estava em stderr, não stdout.

**Correct solution / Solução correta:** Retornar `all: stdout + stderr` no helper, e usar `all.includes(...)` para assertions que podem estar em qualquer stream.

**NEVER REPEAT / NUNCA REPITA:** Em testes de CLI, sempre mesclar stdout + stderr para verificar mensagens, a menos que o teste exija distinguir os streams (ex: validar formato de saída vs erro).

### Números de ponto flutuante quebram soma de pesos — 2026-06-02

**Context / Contexto:** `lib/autoadjust.js`. O cálculo de novos pesos normalizava com `Math.round(v * 1000) / 1000` e depois clamp, mas a soma final ficava 0.999 em vez de 1.000 e valores iam abaixo do mínimo 0.05.

**Problem / Problema:** Clamping antes da normalização fazia o valor mínimo ser violado após re-divisão pela soma. Rounding de cada valor independentemente gerava soma 0.999.

**Correct solution / Solução correta:** Normalizar → round de 2 valores → calcular o 3º como `1 - v1 - v2` → clamp → se clamp quebrou soma, redistribuir a diferença no maior valor.

**NEVER REPEAT / NUNCA REPITA:** Quando 3+ valores precisam somar exatamente 1 com clamp mínimo, calcular o último valor como `1 - soma_dos_outros` e redistribuir diferenças no maior valor após clamping.

### applyWeights deve comparar com externo, não com in-memory — 2026-06-02

**Context / Contexto:** `lib/autoadjust.js` e `test/autoadjust.test.js`. `applyWeights()` comparava contra `routing.CATEGORIES[cat].weight` (in-memory, carregado no startup), mas as categorias podiam já ter sido sobrescritas por execuções anteriores.

**Problem / Problema:** Pesos idênticos aos já persistidos eram reaplicados porque a comparação contra o objeto in-memory via default weights, não os external saved weights.

**Correct solution / Solução correta:** Comparar contra `currentExternal[cat]` (o que está no config file), ou fallback para `defaults` se não houver override externo.

**NEVER REPEAT / NUNCA REPITA:** Em operações de "save only if changed", sempre comparar contra a PERSISTÊNCIA, não contra a referência in-memory que pode estar desatualizada.

### Keyword 'analisar' na categoria errada — 2026-06-02

**Context / Contexto:** `lib/routing.js`, `'analisar'` estava em `reasoning.keywords` mas não em `analysis.keywords`.

**Problem / Problema:** Frases como `"Analisar métricas de performance"` e `"Analisar logs do servidor"` eram classificadas como `reasoning` quando semanticamente são tarefas de análise (analysis). Os testes esperavam `analysis`.

**Correct solution / Solução correta:** Mover `'analisar'` para `analysis.keywords` (mantendo `'analisar dados'` como keyword composta). Os limites entre reasoning e analysis devem refletir a semântica: análise de dados/documentos → analysis; debugging/lógica/matemática → reasoning.

**NEVER REPEAT / NUNCA REPITA:** `'analisar'` pertence a `analysis`, NÃO a `reasoning`. Revisar fronteiras semânticas entre categorias antes de adicionar keywords.

### Renomear pasta sob OneDrive exige esvaziar primeiro — 2026-06-02

**Context / Contexto:** Ao renomear `Educacao/` para `hec-harness-engineering-creator/` no Windows + OneDrive, `Rename-Item` falhou com "arquivo em uso". OneDrive segurava handle do diretório.

**Problem / Problema:** Tanto `Rename-Item` (PowerShell) quanto `ren` (cmd) falham com erro de handle preso. OneDrive mantém referência aberta à pasta para detectar mudanças, mesmo com sync pausada.

**Correct solution / Solução correta:** 
1. `New-Item -ItemType Directory -Path target` (cria nova pasta vazia — não trava)
2. `robocopy source target /E /MOVE` (move conteúdo; exit 1 = sucesso, exit 0 = nada para copiar)
3. Tentar `Remove-Item` ou `cmd /c rmdir` na pasta source agora vazia — se ainda travar (caso comum), deixar a pasta vazia e seguir; ela some quando o processo que segura o handle for reiniciado.

**NEVER REPEAT / NUNCA REPITA:** Em Windows + OneDrive, nunca tente `Rename-Item` direto em pasta com conteúdo se o destino é uma pasta monitorada. Use o padrão `New-Item → robocopy /MOVE → Remove-Item` (nessa ordem).

### Campos inválidos no opencode.json causam ConfigInvalidError — 2026-06-02

**Context / Contexto:** `.opencode/opencode.json`. O OpenCode v1.15.12 falhava com `ConfigInvalidError` em 4 de 5 requests de startup (`config.providers`, `provider.list`, `app.agents`, `config.get`).

**Problem / Problema:** O schema oficial (`https://opencode.ai/config.json`) usa `additionalProperties: false` na raiz do `Config`. Os campos `name`, `version` e `description` não existem no schema e eram rejeitados. Além disso, o valor `"secondary"` para `agent.mode` é inválido — o enum aceita apenas `"subagent"`, `"primary"` ou `"all"`.

**Correct solution / Solução correta:** Remover `name`, `version`, `description` do `opencode.json`. Trocar `"mode": "secondary"` por `"mode": "subagent"`. Sempre validar contra o schema oficial antes de adicionar campos.

**NEVER REPEAT / NUNCA REPITA:** Nunca adicionar campos arbitrários ao `opencode.json` — o schema usa `additionalProperties: false`. Valores de enum (`mode`) devem ser um de: `subagent`, `primary`, `all`. Consultar `https://opencode.ai/config.json` na dúvida.

### `used_percentage` do statusline subestima uso real em até 48 pontos — 2026-06-02

**Context / Contexto:** Documentação do Claude Code (issue #17959) e análise do `cli.js` v2.1.7+: o statusline reporta `used_percentage` baseado em input tokens por conversa, mas o aviso interno de "Context low" é calculado com input + output + system overhead contra uma janela efetiva de ~123k (não 200k).

**Problem / Problema:** Três fontes de cálculo divergem em até **48 pontos percentuais**:

| Source | O que conta | Inclui system overhead | Inclui output |
|--------|-------------|------------------------|---------------|
| Statusline `used_percentage` | Input tokens/conversa | **Não** (~38k excluídos) | **Não** |
| `/context` command | Input tokens/conversa | **Não** | **Não** |
| Aviso interno / auto-compact | Input + output | **Sim** | **Sim** |

Resultado: o aviso de "Context low (6% remaining)" pode disparar com o statusline mostrando **52%**. Confiar cegamente no statusline leva a compactações tardias.

**Correct solution / Solução correta:** Use **heurística defensiva** (ver `patterns.md > Heurística defensiva de gatilhos por % de contexto`): trate o número do statusline como subestimado em ~30-40 pontos. Statusline 50% = real ~80-90%. Aja como se o uso real fosse 30 pontos percentuais acima do mostrado.

**NEVER REPEAT / NUNCA REPITA:** Nunca confie cegamente no `used_percentage` do statusline para decidir quando delegar ou compactar. Sempre aplique a heurística defensiva da tabela em `patterns.md`. Se quiser o número exato, rode `/context` e some system overhead manualmente.

### Ações irreversíveis em OneDrive exigem perguntar antes — 2026-06-02

**Context / Contexto:** Criação de novas harness engineerings (sub-pastas em `harness-engineering/[slug]/`) é uma ação irreversível em Windows + OneDrive. O usuário foi explícito: "obrigatoriamente vc me perguntará o nome e todos os seus detalhes". Mover pasta depois exige o workaround de `New-Item → robocopy /MOVE → Remove-Item` (ver `lessons.md > Renomear pasta sob OneDrive exige esvaziar primeiro`).

**Problem / Problema:** Sem um protocolo explícito, o agente pode "decidir sozinho" e criar arquivos dispersos, sem nomenclatura consistente, e sem alinhamento com o usuário. O custo de reverter é alto (especialmente em OneDrive).

**Correct solution / Solução correta:** Aplicar o **Protocolo de 3 camadas** (ver `patterns.md`): (1) regra em `MEMORY.md`, (2) skill com question tool, (3) agente que recusa sem respostas. Antes de QUALQUER ação irreversível, invocar `/create-harness` (ou skill análoga) que usa o `question` tool para forçar captura estruturada de nome, tipo, localização, objetivo, stack, componentes e publicação.

**NEVER REPEAT / NUNCA REPITA:** Nunca criar uma nova pasta, arquivo, ou recurso irreversível sem antes ter coletado as informações mínimas via `question` tool. Use o protocolo de 3 camadas para TORNAR IMPOSSÍVEL pular essa etapa.

### Question tool > texto livre para decisões estruturadas — 2026-06-02

**Context / Contexto:** Ao criar uma nova harness, as 7 perguntas (nome, tipo, localização, objetivo, stack, componentes, publicação) têm opções pré-definidas. Pedir em texto livre "qual o nome da nova harness?" gera respostas vagas como "uma de dados" (impossível de usar como slug).

**Problem / Problema:** Texto livre do usuário para perguntas com opções discretas tem 3 problemas: (1) respostas vagas que precisam de nova rodada de perguntas, (2) sem estrutura comparável entre múltiplas harnesses, (3) sem campo explícito "Other" para resposta fora das opções.

**Correct solution / Solução correta:** Use o `question` tool do opencode (e do Claude Code) com `options` (lista de escolhas) + `custom: true` (default, sempre dá "Other" como resposta livre). Multi-seleção: `multiple: true`. Resultado: captura estruturada, comparável, e com fallback para resposta livre.

**NEVER REPEAT / NUNCA REPITA:** Em decisões com opções discretas (múltipla escolha), NUNCA peça em texto livre. Use `question` tool com `options` + `multiple` quando aplicável. Texto livre é só para campos verdadeiramente abertos ("descreva o objetivo em 1 frase").
