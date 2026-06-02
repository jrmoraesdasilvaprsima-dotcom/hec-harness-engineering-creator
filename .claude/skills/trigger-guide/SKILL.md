---
name: trigger-guide
description: Shows the rules for when to delegate to subagents based on context usage. Use proactively when the main session feels heavy, before starting a new phase, or when the user asks "should I delegate?". Does NOT fork — runs in the main session so the orchestrator can decide.
argument-hint: "[optional: current context %]"
---

# Skill: trigger-guide

Decision aid for the orchestrator: **when to delegate, when to work directly, when to compact**. Read the main session's current `used_percentage` (statusline or `/context`) and apply the heuristic below.

> ⚠️ **Heurística defensiva**: o `used_percentage` do statusline do Claude Code **subestima em até 48 pontos percentuais** — não conta system prompt, tools, MCP, nem output tokens. O aviso interno real de "Context low" dispara quando o uso real chega a ~94%. **Seja conservador.**

## Decision matrix

| Statusline | Uso real estimado | Ação do orquestrador |
|------------|-------------------|----------------------|
| < 30% | < 50% | Trabalhar direto. Sub-agente = overhead. |
| 30-50% | 50-70% | Trabalho direto para tarefas pequenas. Considerar `/deep-research` para varreduras grandes. |
| 50-70% | 70-85% | **Delegar leituras grandes via `/deep-research`.** Não fazer `Read`/`Grep` em massa no principal. |
| 70-85% | 85-95% | **Delegar tudo que for verbose.** Skills com `context: fork` são obrigatórias. |
| 85-95% | 95-100% | **`/compact` iminente.** Salvar aprendizados via `/cost-report`. Considerar nova sessão com handoff via spec. |
| > 95% | > 100% | `/compact` automático disparado. Se ainda pesado, encerrar sessão e abrir nova passando o spec como contexto. |

## Which skill / agent for which task

| Tarefa | Use |
|--------|-----|
| Mapear código, ler muitos arquivos | `/deep-research` (Explore, Haiku, read-only) |
| Implementar uma mudança escopada | `/safe-edit` (executor, Sonnet, write) |
| Validar adversarialmente antes de merge | `/test-cycle` (validador, Haiku, worktree) |
| Destilar aprendizados no fim da sessão | `/cost-report` (arquivista, Haiku, project memory) |
| Escrever uma spec / PRD | agent `planner` (Sonnet) |
| Revisar código sem modificar | agent `code-reviewer` (Sonnet, worktree) |
| Pesquisar sem mudar nada | agent `researcher` (Haiku, worktree, project memory) |

## Quick rules of thumb

- **Mais de 1 sub-agente em paralelo**: SIM, mas limite a 3-5 (5-6 tasks por sub-agente).
- **Sub-agentes que não podem chamar sub-agentes**: por design (anti-nesting). O orquestrador é sempre o coordenador.
- **MCP inline no sub-agente**: use quando o sub-agente precisa de um MCP que o principal não precisa — mantém o principal limpo.
- **Auto-compact**: padrão em 95%. Para compactar antes, `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE=50` no env (global) ou rode `/compact` manualmente.

## Three questions before any delegation

1. **Isso infla o principal?** Se sim, delegue. Se não, faça direto.
2. **O sub-agente tem o que precisa?** Tools, MCP, memória, modelo certo. Se não, configure antes de delegar.
3. **Como vou saber se deu certo?** Defina o output esperado ANTES de delegar. Se não consegue descrever, não delegue.

## After applying this guide

The orchestrator should:
1. Pick the right skill from the table above
2. Invoke it with a clear argument
3. Receive the summary
4. Decide next step based on the verdict

The user should rarely need to invoke this skill — the orchestrator should apply it automatically.
