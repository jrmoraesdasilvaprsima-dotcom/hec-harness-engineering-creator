# Architectural Decisions / Decisões Arquiteturais

> Record BEFORE implementing significant decisions. Check before refactoring or proposing architectural changes.
> Registre ANTES de implementar decisões significativas. Consulte antes de refatorar ou propor mudanças de arquitetura.

<!--
ENTRY FORMAT / FORMATO DE ENTRADA:

## [Decision title / Título da decisão] — YYYY-MM-DD
**Context / Contexto:** why this decision was needed
**Decision / Decisão:** what was chosen
**Discarded alternatives / Alternativas descartadas:** what was considered and why not chosen
**Consequences / Consequências:** expected impacts (positive and negative)
**Status:** active | replaced by [link]
-->

<!-- Add entries here / Adicione entradas aqui -->

## Renomear pasta local para coincidir com o repo GitHub — 2026-06-02

**Context / Contexto:** Após decidir publicar em `hec-harness-engineering-creator`, a pasta local ainda se chamava `Educacao/` (nome histórico pré-definição do produto). Divergência local ↔ remoto dificulta navegação e bate com a regra "uma fonte de verdade" do harness.

**Decision / Decisão:** Renomear a pasta local de `Educacao` para `hec-harness-engineering-creator` e atualizar toda a documentação que referenciava o nome antigo. O nome do repo GitHub virou a verdade canônica do projeto.

**Discarded alternatives / Alternativas descartadas:**
- Manter `Educacao` no local e usar `hec-harness-engineering-creator` no GitHub — gera inconsistência entre URLs e filesystem
- Renomear o repo para `Educacao` — esconde a identidade do produto

**Consequences / Consequências:**
- Positivas: path local = path do repo = nome do projeto
- Negativas: histórico de IA/clientes que tinham a pasta `Educacao` como referência precisa atualizar atalhos

**Status:** active

## Publicar HEC como template no GitHub — 2026-06-02

**Context / Contexto:** HEC completo localmente (93 testes passando, CLI funcional, todas as camadas do harness implementadas). A spec `github-setup` pedia publicação no GitHub como template público.

**Decision / Decisão:** Publicar em `jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator` (repo pessoal do usuário) — não no `ecodelearn/template-claude-code-open` original.

**Update / Atualização 2026-06-02:** Nome do repo renomeado de `Harness-Engineering-Creator-HEC-` para `hec-harness-engineering-creator` (kebab-case limpo, sem hífen final).

**Discarded alternatives / Alternativas descartadas:**
- Publicar como `ecodelearn/template-claude-code-open` — exige permissão na org `ecodelearn`, que não temos
- Manter privado — bloqueia a comunidade de usar o template

**Consequences / Consequências:**
- Positivas: owner tem controle total, publicação imediata, MIT permite forking
- Negativas: o repo `ecodelearn/template-claude-code-open` original não recebe créditos na URL do template final (mas é creditado no README como base)

**Status:** active

## Bootstrap script para publicação one-shot — 2026-06-02

**Context / Contexto:** Ambiente Windows sem `git`/`gh` instalado. Não foi possível executar push diretamente.

**Decision / Decisão:** Criar `scripts/publish-to-github.sh` e `scripts/publish-to-github.ps1` que encapsulam todo o fluxo (init, commit, create, push, enable-template, test). Scripts idempotentes: detectam `.git` existente, repo já criado, e estado limpo.

**Discarded alternatives / Alternativas descartadas:**
- Pedir para o usuário rodar comandos um por um — propenso a erro de digitação
- Incluir install de git/gh no script — install requer privilégio admin e interação do usuário

**Consequences / Consequências:**
- Positivas: usuário roda UM comando, script é re-executável, versão `.sh` cobre WSL/Linux
- Negativas: usuário ainda precisa instalar git+gh antes (não automatizável)

**Status:** active

## Localização de novas harness engineerings — 2026-06-02

**Context / Contexto:** O HEC é um template que cria "harness engineerings" (sub-produtos). Sem localização canônica, cada nova harness pode acabar em `lib/`, `examples/`, ou em pasta-irmã — espalhando o catálogo. O usuário pediu explicitamente para "definir a pasta das harness engineering novas".

**Decision / Decisão:** Novas harness engineerings são criadas em `hec-harness-engineering-creator/harness-engineering/[slug]/` — pasta-irmã de `.claude/`, `scripts/`, `lib/`. Funciona como "catálogo" versionado junto com o HEC. Cada harness tem sua própria sub-estrutura completa (`.claude/`, `scripts/`, `lib/`, `README.md`).

**Discarded alternatives / Alternativas descartadas:**
- Pasta-irmã no `OneDrive/.../Antigravity/[slug]/` — perde versionamento conjunto; precisa de git init separado
- Repo separado por harness (uma org/repo por harness) — overhead alto de publicação para fase inicial
- Sub-pasta dentro de `lib/` — mistura código de harness com código do HEC, viola separação de responsabilidades
- Sub-pasta dentro de `examples/` — `examples/` é para amostras pequenas, não produtos completos

**Consequences / Consequências:**
- Positivas: catálogo versionado junto; mover para repo separado depois é trivial (mover pasta + ajustar `MEMORY.md`); permite diff entre harnesses via `git log harness-engineering/`
- Negativas: catálogo "engorda" o repo do HEC; para distribuição pública, cada harness precisa ser movida para repo próprio eventualmente

**Status:** active

## Protocolo de forja (question antes de criar) — 2026-06-02

**Context / Contexto:** O usuário foi explícito: "obrigatoriamente vc me perguntará o nome e todos os seus detalhes" antes de criar uma nova harness. Sem um protocolo, o agente pode "decidir sozinho" e criar arquivos irreversíveis. Criar arquivos em OneDrive + Windows é custoso de reverter (ver `lessons.md > Renomear pasta sob OneDrive exige esvaziar primeiro`).

**Decision / Decisão:** 3 camadas redundantes que TORNAM IMPOSSÍVEL criar uma nova harness sem antes perguntar:

1. **Regra em `MEMORY.md`** (sempre carregada): "PROTOCOLO DE FORJA: antes de criar uma nova harness, é OBRIGATÓRIO usar `/create-harness`"
2. **Skill `/create-harness`** com `disable-model-invocation: true` (só usuário invoca) + question tool embutido no body com 7 perguntas fixas
3. **Agente `harness-forge`** cujo system prompt diz "RECUSE se as 7 respostas não estiverem presentes"

**Discarded alternatives / Alternativas descartadas:**
- Hook PreToolUse verificando path — complexo, frágil, fácil de burlar
- Apenas regra em `lessons.md` (recomendação) — esquecível, baixo sinal
- Apenas em skill (sem regra em MEMORY) — Claude pode pular a skill e ir direto pro agente
- Apenas no agente (sem skill) — usuário não tem como invocar o question protocol

**Consequences / Consequências:**
- Positivas: 3 chances de barrar criação não-autorizada; cada camada reforça a próxima; protocolo é auditável (ler `forge-protocol.md`)
- Negativas: redundância aumenta superfície de manutenção; se uma camada divergir das outras, confusão

**Status:** active

## Multi-agent strategy (orquestrador + sub-agentes em standby) — 2026-06-02

**Context / Contexto:** O usuário pediu uma estratégia que "acerte mais (alucine menos), gaste menos e entregue mais rápido". Baseado em três fontes convergentes: vídeo Waldemar Neto (Dev Lab), padrão unificado de Hermes/Codex/Claude Code, e Anthropic Research mostrando +90,2% de qualidade em time multi-agente vs agente único.

**Decision / Decisão:** Implementar 3 novos sub-agentes em standby (executor, validador, arquivista) que se juntam aos 3 existentes (planner, code-reviewer, researcher) totalizando 6. Mais 5 skills com `context: fork` (deep-research, safe-edit, test-cycle, cost-report, trigger-guide) que isolam operações verbose do contexto principal. Triangulação obrigatória: pesquisador (Haiku, mapeia) → executor (Sonnet, escreve) → validador (Haiku, gate adversarial).

**Discarded alternatives / Alternativas descartadas:**
- Apenas 1 agente com todas as funções — perde isolamento de contexto, alucina mais
- 5+ sub-agentes — overhead de coordenação > ganho (regra Anthropic: 3-5 companheiros)
- Skills inline (sem `context: fork`) — inflam contexto principal
- Validador em Sonnet — Haiku é mais "cego" e adversarial, tem menos viés de "confirmar o que o executor produziu"

**Consequences / Consequências:**
- Positivas: +90% qualidade (Anthropic Research), contexto principal 50%+ menor, paralelismo real
- Negativas: ~15x mais tokens consumidos (compensado pela qualidade); curva de aprendizado para o usuário saber quando delegar; documentado em `trigger-guide` skill

**Status:** active

## 6 técnicas de raciocínio em todos os 7 agentes — 2026-06-02

**Context / Contexto:** O usuário pediu para verificar se 6 técnicas de raciocínio (CoT, RAG, Self-Consistency, RSIP, ToT-5, S2A) estavam sendo usadas. Pesquisa em Anthropic, OpenAI e Hermes confirmou que todas ainda são relevantes. O usuário então pediu "Implementar nos 7 agentes AGORA".

**Decision / Decisão:** Cada técnica foi distribuída onde dá mais retorno:

- **S2A** (System 2 Attention): em todos os 7 agentes — filtro de input antes de qualquer `Read`. Custo ~50 tokens mentais, economia potencial de milhares.
- **RAG leve** (Grep+Glob multi-fontes, sem vector store): em todos os 7 agentes — substituir `Read` inteiro por `Grep+Glob` seletivo. Custo ~200-500 tokens vs Read de arquivo grande.
- **ToT-5** (Tree-of-Thoughts, 5 abordagens): só no planner — gerar 5 designs, comparar, podar. Custo ~2000 tokens, só compensa em design.
- **Self-Consistency** (3 execuções independentes): só no validador — rodar validação 3x, maioria decide. Custo 3x, só compensa em gate de produção.
- **RSIP** (Recursive Self-Improvement via iteração): executor (fix loop max 3), validador (re-validate loop max 3), harness-forge (self-check antes de reportar). Iteração controlada, não recursão infinita.
- **CoT**: já estava embutido como protocolos passo-a-passo em todos os agentes — não precisou de mudança.

**Discarded alternatives / Alternativas descartadas:**
- ToT-5 em todos os agentes — generate 5 of everything is wasteful, especially for executor
- Self-Consistency em todos os agentes — 3x cost in every agent would multiply session cost by 3-5x
- RAG completo (vector store + embedding) — overkill for this project size; Grep+Glob is sufficient
- RSIP sem limite de iteração — risco de loop infinito
- S2A como skill separada — não precisava, é uma linha mental antes de cada ação

**Consequences / Consequências:**
- Positivas: todos os 7 agentes filtram input (S2A), todos lêm eficientemente (RAG leve), cada técnica está onde mais agrega
- Negativas: Self-Consistency 3x no validador é caro (~3x validação normal) — mas só em validações críticas; ToT-5 adiciona ~2000 tokens ao planejamento — mas é o lugar certo

**Status:** active
