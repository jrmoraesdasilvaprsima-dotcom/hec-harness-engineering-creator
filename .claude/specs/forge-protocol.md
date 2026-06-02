# Spec: forge-protocol

**Status:** `in-progress`
**Slug:** `hec-harness-engineering-creator::forge-protocol`
**Sprint:** 2
**Created / Criado em:** 2026-06-02
**Last updated / Última atualização:** 2026-06-02

---

## Objective / Objetivo

Estabelecer o **protocolo obrigatório** para criar uma nova "harness engineering" a partir do HEC. Define (a) a localização canônica da pasta, e (b) o controle que obriga o agente a perguntar o nome e todos os detalhes ANTES de criar qualquer arquivo.

## Technical context / Contexto técnico

O HEC é um template que cria outras "harness engineerings" (sub-produtos). Sem um protocolo explícito, o agente principal pode criar arquivos dispersos pelo filesystem, sem nomenclatura consistente, e sem alinhamento com o usuário sobre o escopo.

O usuário foi explícito: "obrigatoriamente vc me perguntará o nome e todos os seus detalhes" — isso precisa ser IMPOSSÍVEL de pular, não apenas recomendado.

## Out of scope / Fora do escopo

- Migrar harnesses já existentes (se houver) para a nova pasta
- Criar a primeira harness de fato (isso é trabalho de uma spec futura)
- Definir o catálogo de tipos de harness (template, library, app)
- Auto-numeração ou versionamento de harnesses

## Technical decisions / Decisões técnicas

- **(a) Localização da pasta:** `hec-harness-engineering-creator/harness-engineering/[slug]/` — pasta-irmã de `.claude/`, `scripts/`, `lib/`. Cria um "catálogo" de harnesses versionado junto com o HEC. **Descartadas:** pasta irmã no `OneDrive/.../Antigravity/` (perde versionamento conjunto); repo separado por harness (overhead alto para fase inicial); sub-pasta dentro de `lib/` (mistura código de harness com código do HEC).
- **(b) Controle de questionamento obrigatório:** 3 camadas redundantes — (1) regra em `MEMORY.md` carregada em toda sessão, (2) skill dedicada `create-harness` que tem o `question` protocol no body, (3) agente `harness-forge` cujo system prompt reforça. **Descartadas:** hook de PreToolUse (complexidade alta, frágil); apenas recomendação em lessons.md (fraco, esquecível); apenas em skill (Claude pode pular se não usar a skill).
- **Skill `create-harness` com `disable-model-invocation: true`** — só o usuário pode invocar. Evita que o Claude "se auto-invocar" tentando criar uma harness sem perguntar. **Descartado:** deixar auto-invocável (risco alto de criação não-autorizada).
- **Agente `harness-forge` é o executor** — recebe as respostas do question tool e cria a estrutura. É separado do orquestrador para isolar contexto (a criação pode ser verbose — gera muitos arquivos). **Descartado:** orquestrador fazer tudo (incha contexto); o `executor` genérico (criado na spec `multi-agent-strategy` — é genérico, não conhece a estrutura de harness).
- **7 perguntas obrigatórias, em ordem fixa** — nome/slug, tipo, localização, objetivo, stack, componentes iniciais, publicação. Cobrem o mínimo para criar a estrutura sem ambiguidade. **Descartado:** 3-4 perguntas (insuficiente — gera suposição); 15+ perguntas (paralisia de escolha).
- **Question tool do opencode deve ser usado** — a interface estruturada (vs texto livre) força o usuário a escolher entre opções + tem campo "Other" para resposta livre. Garante captura estruturada.

## Dependencies / Dependências

- **Depends on / Depende de:** `multi-agent-strategy` (usa o conceito de skill + agente + spec + memory)
- **Blocks / Bloqueia:** qualquer spec que pretenda criar uma nova harness

## Relevant files / Arquivos relevantes

- `.claude/specs/forge-protocol.md` — este spec
- `.claude/skills/create-harness/SKILL.md` — skill que contém o question protocol
- `.claude/agents/harness-forge.md` — agente executor
- `.claude/agents/README.md` — adicionar linha para `harness-forge`
- `.claude/skills/README.md` — adicionar linha para `/create-harness`
- `.claude/memory/MEMORY.md` — regra de "perguntar antes de criar harness"
- `.claude/memory/decisions.md` — entrada sobre localização da pasta
- `.claude/memory/patterns.md` — entrada sobre o protocolo de 3 camadas
- `.claude/memory/lessons.md` — entrada sobre por que question tool é obrigatório
- `.claude/specs/INDEX.md` — adicionar ao In progress

## Acceptance criteria / Critérios de aceite

- [ ] `.claude/skills/create-harness/SKILL.md` existe
- [ ] Frontmatter da skill tem `disable-model-invocation: true` E **NÃO** tem `context: fork` (precisa rodar no principal)
- [ ] Body da skill tem o question protocol com 7 perguntas na ordem
- [ ] `.claude/agents/harness-forge.md` existe
- [ ] System prompt do `harness-forge` contém a frase "NUNCA crie arquivos sem antes receber as 7 respostas do question tool"
- [ ] `.claude/agents/README.md` lista 7 agentes (planner, code-reviewer, researcher, executor, validador, arquivista, harness-forge)
- [ ] `.claude/skills/README.md` lista 14 skills (9 originais + 5 multi-agent + create-harness, mas só 10 se trigger-guide não contar como novo)
- [ ] `.claude/memory/MEMORY.md` tem a regra em "Regras não-negociáveis"
- [ ] `.claude/memory/decisions.md` tem entrada "Localização de novas harness engineerings" com data 2026-06-02
- [ ] `.claude/memory/patterns.md` tem entrada "Protocolo de 3 camadas para forçar questionamento"
- [ ] `.claude/memory/lessons.md` tem entrada sobre question tool vs texto livre
- [ ] `.claude/specs/INDEX.md` mostra `forge-protocol` em "In progress"

## Tasks / Tarefas

- [ ] Criar `.claude/skills/create-harness/SKILL.md`
- [ ] Criar `.claude/agents/harness-forge.md`
- [ ] Atualizar `.claude/agents/README.md` com 7 agentes
- [ ] Atualizar `.claude/skills/README.md` com 14 skills
- [ ] Atualizar `.claude/memory/MEMORY.md` com regra "perguntar antes de criar"
- [ ] Atualizar `.claude/memory/decisions.md` com decisão de localização
- [ ] Atualizar `.claude/memory/patterns.md` com padrão de 3 camadas
- [ ] Atualizar `.claude/memory/lessons.md` com heurística de question tool
- [ ] Atualizar `.claude/specs/INDEX.md` movendo spec para In progress
- [ ] Validação manual: invocar `/create-harness` e confirmar que as 7 perguntas aparecem
- [ ] Validação manual: tentar invocar `harness-forge` direto (sem respostas) e confirmar que ele recusa

---

## How to resume / Como retomar este trabalho

**Current state / Estado atual:** Spec criada. Skill `create-harness` e agente `harness-forge` não implementados. MEMORY/decision/pattern/lesson não atualizados.

**Next step / Próximo passo:** Criar `.claude/skills/create-harness/SKILL.md` com o question protocol completo (7 perguntas detalhadas, com opções pré-definidas e campo "Other"). Depois criar `.claude/agents/harness-forge.md` cujo system prompt é a recíproca: "você só age se receber as 7 respostas".

**Blockers / Bloqueadores:** nenhum

---

## Verification / Verificação

1. **Skill invoca question tool corretamente:**
   - Usuário digita `/create-harness`
   - 7 perguntas aparecem em sequência
   - Usuário pode responder "Other" em qualquer uma para resposta livre

2. **Agente recusa sem respostas:**
   - Orquestrador tenta `Use the harness-forge agent to create a new harness`
   - Agente retorna: "Recusado. Preciso das 7 respostas do question tool primeiro."

3. **Localização respeitada:**
   - Após responder as 7 perguntas, harness é criada em `hec-harness-engineering-creator/harness-engineering/[slug]/`
   - Nenhum arquivo do HEC é tocado

4. **Regra em MEMORY.md é visível:**
   - Abrir nova sessão
   - Perguntar "como criar uma nova harness?"
   - Claude cita a regra e oferece `/create-harness`

## Implementation notes / Notas de implementação

- **Por que 7 perguntas e não 5?** Empírico: 5 cobre o mínimo (nome, tipo, objetivo, stack, localização). 7 adiciona: (6) componentes iniciais, (7) publicação. Componentes iniciais é crítico — define se a harness herda o que criamos (multi-agent strategy) ou começa vazia. Publicação define se a harness vai pro GitHub ou fica local.
- **Por que a skill NÃO tem `context: fork`?** Porque o question tool precisa rodar no orquestrador (sessão principal) para que o usuário veja as opções. Em sub-agente, o usuário não veria as perguntas — receberia só o resultado.
- **Por que o `harness-forge` é separado do `executor`?** Porque `executor` é genérico (qualquer mudança escopada). `harness-forge` conhece a estrutura de uma harness engineering (sabe criar `.claude/`, `scripts/`, `lib/`, `adopt.sh`, etc.). Misturar = poluir o system prompt do executor genérico.
- **Question tool do opencode tem `multiple: true` e `custom: true` (campo "Other" automático).** Use `multiple: true` para perguntas de multi-seleção (stack, componentes). Use `custom: true` (default) para todas — sempre dá a opção de resposta livre.
- **Ordem das perguntas importa:** comece com nome (mais importante), termine com publicação (mais opcional). O usuário pode pular perguntas "Other" com texto "(pular)" e o agente pergunta de novo.
