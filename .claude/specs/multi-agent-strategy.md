# Spec: multi-agent-strategy

**Status:** `done`

> **Update 2026-06-02:** 6 técnicas de raciocínio (S2A, RAG leve, ToT-5, Self-Consistency, RSIP, CoT) implementadas em todos os 7 agentes. Distribuição otimizada: S2A+RAG leve em todos, ToT-5 só no planner, Self-Consistency só no validador, RSIP em executor+validador+harness-forge, CoT já embutido em protocolos.
**Slug:** `hec-harness-engineering-creator::multi-agent-strategy`
**Sprint:** 2
**Created / Criado em:** 2026-06-02
**Last updated / Última atualização:** 2026-06-02

---

## Objective / Objetivo

Implementar a estratégia multi-agente (orquestrador + sub-agentes em standby + skills isoláveis + MCP) que maximiza três objetivos simultâneos: **acerta mais** (triangulação reduz alucinação), **gasta menos** (modelo certo para cada sub-tarefa, contexto isolado), **entrega mais rápido** (paralelismo, pré-load, gate de validação).

## Technical context / Contexto técnico

Baseado em três fontes convergentes:
- **Vídeo Waldemar Neto (Dev Lab)**: 4 camadas (Rules + Skills + MCP + Sub-agentes), sub-agente com janela isolada é o mecanismo primário de economia de contexto
- **Hermes Agent, Codex CLI, Claude Code**: padrão unificado `orquestrador + sub-agentes isolados + skills isoláveis + MCP`. Sub-agentes não podem chamar sub-agentes (anti-nesting infinito)
- **Anthropic Research**: time de multi-agente com pesquisador+executor+validador atinge +90,2% de qualidade vs agente único (a custo de ~15x tokens)

Estado atual no repo:
- 3 agentes: `planner` (Sonnet, planeja), `code-reviewer` (Sonnet, review), `researcher` (Haiku, pesquisa read-only)
- Nenhum agente executor com permissão de escrita
- Nenhum validador adversarial dedicado
- Nenhuma skill com `context: fork`
- Sem documentação de gatilhos por % de contexto

## Out of scope / Fora do escopo

- Implementar agent teams (próximo nível acima de sub-agentes — independentes, comunicam entre si)
- Adicionar MCP servers novos — usar os que já existem
- Reescrever agentes existentes (`planner`, `code-reviewer`, `researcher`)
- Publicar como feature nova no README

## Technical decisions / Decisões técnicas

- **3 novos agentes em standby** (não executam por conta própria, são invocados pelo orquestrador) — `executor` (Sonnet, write), `validador` (Haiku, read-only adversarial), `arquivista` (Haiku, escreve em `.claude/agent-memory/`) — descarte: criar 5+ agentes (overhead de coordenação > ganho com ≤ 4 sub-agentes em paralelo)
- **Triangulação obrigatória para mudanças em código de produção**: `pesquisador` (Haiku) → `executor` (Sonnet) → `validador` (Haiku) — descarte: executor sozinho (mais rápido mas alucina mais); validador + executor sem pesquisador separado (perde isolamento)
- **Skills com `context: fork` para isolar operações verbose** — `deep-research`, `safe-edit`, `test-cycle`, `cost-report` — descarte: skills inline no principal (incha contexto); skills em sub-agente sem `context: fork` (não isola)
- **Heurística defensiva de gatilho por %** (não confiar no `used_percentage` do statusline — subestima em até 48 pontos): 30% começa a considerar delegar, 50% delegar leituras grandes, 70% delegar tudo verbose, 85% /compact — descarte: auto-compact em 95% (default Claude Code, tarde demais); override em 50% (50% real ≠ 50% statusline)
- **Documentar em `patterns.md` + skill `/trigger-guide`**: regras precisam ser visíveis e invocáveis — descarte: doc só em lessons.md (baixa recall); skill sem pattern (sem fonte da verdade)

## Dependencies / Dependências

- **Depends on / Depende de:** nenhuma (3 agentes existentes + MCP já configurado)
- **Blocks / Bloqueia:** nada

## Relevant files / Arquivos relevantes

- `.claude/agents/executor.md` — novo (Sonnet, escopo de escrita, sem MCP inline)
- `.claude/agents/validador.md` — novo (Haiku, read-only, modelo adversarial)
- `.claude/agents/arquivista.md` — novo (Haiku, escreve em agent-memory)
- `.claude/agents/README.md` — atualizar tabela com os 3 novos
- `.claude/skills/deep-research/SKILL.md` — novo (`context: fork`, `agent: Explore`)
- `.claude/skills/safe-edit/SKILL.md` — novo (`context: fork`, `agent: executor`)
- `.claude/skills/test-cycle/SKILL.md` — novo (`context: fork`, `agent: validador`)
- `.claude/skills/cost-report/SKILL.md` — novo (`context: fork`, `agent: arquivista`)
- `.claude/skills/trigger-guide/SKILL.md` — novo (sem fork — invoca direto)
- `.claude/memory/patterns.md` — adicionar padrão "Gatilhos por % de contexto"
- `.claude/memory/decisions.md` — adicionar decisão arquitetural
- `.claude/memory/lessons.md` — adicionar heurística defensiva do statusline
- `.claude/memory/MEMORY.md` — listar os 3 novos agentes
- `.claude/specs/INDEX.md` — mover spec para in-progress, adicionar Done quando acabar

## Acceptance criteria / Critérios de aceite

- [ ] `.claude/agents/executor.md` existe, com `model: sonnet`, `tools: Read, Write, Edit, Bash, Glob, Grep`, sem `isolation: worktree` (precisa trabalhar no repo principal)
- [ ] `.claude/agents/validador.md` existe, com `model: haiku`, `tools: Read, Glob, Grep, Bash` (só para rodar testes), `isolation: worktree`, prompt adversarial explícito ("ache falhas, não confirme")
- [ ] `.claude/agents/arquivista.md` existe, com `model: haiku`, `tools: Read, Write, Glob, Grep`, `memory: project`, prompt focado em destilar 1 frase
- [ ] `.claude/agents/README.md` lista os 6 agentes com `description` clara
- [ ] `.claude/skills/deep-research/SKILL.md` tem `context: fork` e `agent: Explore`
- [ ] `.claude/skills/safe-edit/SKILL.md` tem `context: fork` e `agent: executor`
- [ ] `.claude/skills/test-cycle/SKILL.md` tem `context: fork` e `agent: validador`
- [ ] `.claude/skills/cost-report/SKILL.md` tem `context: fork` e `agent: arquivista`
- [ ] `.claude/skills/trigger-guide/SKILL.md` existe, sem fork, mostra tabela de gatilhos
- [ ] `.claude/memory/patterns.md` tem seção "Gatilhos por % de contexto" com heurística defensiva
- [ ] `.claude/memory/decisions.md` tem entrada "Estratégia multi-agente com triangulação"
- [ ] `.claude/memory/lessons.md` tem entrada sobre `used_percentage` subestimar
- [ ] `.claude/memory/MEMORY.md` lista os 6 agentes na seção "Integrações ativas"
- [ ] `.claude/specs/INDEX.md` mostra esta spec em "In progress" ou "Done"

## Tasks / Tarefas

- [x] Criar `.claude/agents/executor.md`
- [x] Criar `.claude/agents/validador.md`
- [x] Criar `.claude/agents/arquivista.md`
- [x] Atualizar `.claude/agents/README.md`
- [x] Criar `.claude/skills/deep-research/SKILL.md`
- [x] Criar `.claude/skills/safe-edit/SKILL.md`
- [x] Criar `.claude/skills/test-cycle/SKILL.md`
- [x] Criar `.claude/skills/cost-report/SKILL.md`
- [x] Criar `.claude/skills/trigger-guide/SKILL.md`
- [x] Atualizar `.claude/memory/patterns.md` com padrão de gatilhos + distribuição de técnicas
- [x] Atualizar `.claude/memory/decisions.md` com decisão arquitetural + técnicas de raciocínio
- [x] Atualizar `.claude/memory/lessons.md` com heurística defensiva
- [x] Atualizar `.claude/memory/MEMORY.md` com lista de agentes
- [x] Implementar S2A + RAG leve em todos os 7 agentes
- [x] Implementar ToT-5 no planner
- [x] Implementar Self-Consistency 3x no validador
- [x] Implementar RSIP em executor + validador + harness-forge
- [x] Atualizar `.claude/specs/INDEX.md` (mover para Done)
- [ ] Validação manual: rodar `/agents` no Claude Code e ver os 6 agentes listados
- [ ] Validação manual: invocar `/deep-research` e confirmar que rodou em sub-agente (não no principal)

---

## How to resume / Como retomar este trabalho

**Current state / Estado atual:** Spec concluída. 3 agentes novos (executor, validador, arquivista) + 7 agentes com técnicas de raciocínio (S2A, RAG leve, ToT-5, Self-Consistency, RSIP, CoT). 5 skills com `context: fork`. Documentação em patterns/decisions/lessons/MEMORY atualizada. Pendente: validação manual (`/agents`, `/deep-research`).

**Next step / Próximo passo:** Validação manual dos agentes e skills.

**Blockers / Bloqueadores:** nenhum

---

## Verification / Verificação

Como validar que funciona:

1. **Sub-agentes aparecem no Claude Code:**
   ```bash
   /agents
   ```
   Esperado: 6 agentes na aba Library (3 originais + 3 novos)

2. **Triangulação funciona end-to-end:**
   - Tarefa: "adicione validação de e-mail no form de cadastro"
   - Esperado: orquestrador invoca `researcher` (mapa) → `executor` (escreve) → `validador` (testa)
   - Validador retorna: "passou / falhou em [N] checks"

3. **Skills isolam contexto:**
   - Rodar `/deep-research` em uma sessão com 60% de contexto
   - Verificar que o statusline do principal não cresceu proporcionalmente ao trabalho do sub-agente

4. **Gatilhos corretos:**
   - Em 30% contexto: orquestrador não delega (trabalho direto)
   - Em 70% contexto: orquestrador prefere skills com `context: fork`

## Implementation notes / Notas de implementação

- **Por que `arquivista` é separado de `executor`?** Porque arquivar é uma função cognitiva diferente de executar. Arquivar exige destilar (1 frase por memória), executar exige implementar (vários arquivos). Misturar = pior em ambos.
- **Por que `validador` em Haiku e não em Sonnet?** Validação adversarial funciona melhor com modelo mais "cego" — Haiku não tem o viés de "confirmar o que o Sonnet produziu" porque foi treinado para ser literal, não para colaborar.
- **Por que `executor` sem `isolation: worktree`?** Porque o executor PRECISA escrever no repo real. Worktree é para agentes read-only.
- **Skills com `context: fork` sem `disable-model-invocation: true`?** Sim — quero que Claude invoque `/deep-research` automaticamente quando perceber que a tarefa é de pesquisa. Sem `disable-model-invocation`, o orchestrator decide.
- **MCP inline não está nesta spec.** Decidi deixar para uma spec futura — adiciona complexidade (precisa saber quais MCPs usar em qual agente) sem ganho imediato.
- **Auto-compact em 50% via `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE=50` não está configurado.** Documentamos a heurística defensiva, mas não alteramos config global — pode quebrar outras sessões. O usuário pode adicionar depois se quiser.
