# Agents available

Invoke explicitly by name. Agents run in their own context window with isolated tools and permissions.

| Agent | File | When to use |
|-------|------|-------------|
| `planner` | `planner.md` | Generate PRDs and implementation plans before any code |
| `code-reviewer` | `code-reviewer.md` | Review code without modifying anything — isolated worktree |
| `researcher` | `researcher.md` | Explore large repositories, map structure — isolated worktree, accumulates memory |
| `executor` | `executor.md` | Implement a scoped code change — writes to repo, no isolation |
| `validador` | `validador.md` | Adversarial validation before merge — read-only, isolated worktree, Haiku |
| `arquivista` | `arquivista.md` | Distill session learnings into project memory — Haiku, project memory |
| `harness-forge` | `harness-forge.md` | Create a new harness engineering — refuses without 7 answers from `/create-harness` |

## How to invoke

```
Use the code-reviewer agent to analyze the auth module
Use the researcher agent to map how the payment system works
Use the planner agent to create a spec for the reports feature
Use the executor agent to add e-mail validation in the signup form
Use the validador agent to check the e-mail validation change
Use the arquivista agent to record today's lessons
Use the harness-forge agent to create a new harness called harness-data-pipeline
```

## The triangulation pattern (multi-agent)

For changes that affect production code, use the canonical flow:

1. `researcher` (Haiku, read-only) — map the area, return `file:line`
2. `executor` (Sonnet, write) — implement the minimum change
3. `validador` (Haiku, worktree, adversarial) — gate before merge

Each step has an expected output defined BEFORE invocation. If you can't describe the output, don't invoke the agent. See `patterns.md > Triangulação pesquisador + executor + validador` for the full pattern.

## Key frontmatter fields

| Field | Description |
|-------|-------------|
| `description` | **Critical** — the orchestrator reads only this to decide whether to delegate. Use strong keywords and "Use proactively..." |
| `tools` | Allowed tools (allowlist). Inherits all if omitted |
| `model` | `sonnet`, `opus`, `haiku`, or `inherit` |
| `isolation: worktree` | Runs in a temporary git worktree — safe for read-heavy agents |
| `memory: project` | Persistent memory at `.claude/agent-memory/<name>/` — committed to git, shared with team |
| `memory: local` | Persistent memory at `.claude/agent-memory-local/<name>/` — gitignored, machine-local |

## Memory scopes

| Scope | Location | Committed to git? |
|-------|----------|-------------------|
| `user` | `~/.claude/agent-memory/<name>/` | No |
| `project` | `.claude/agent-memory/<name>/` | Yes — shared with team |
| `local` | `.claude/agent-memory-local/<name>/` | No — gitignored |

## Adding a new agent

Create `.claude/agents/<name>.md` with YAML frontmatter + system prompt body.

Write a strong `description` — it's the only thing the orchestrator reads to decide delegation.
Use "Use proactively" if you want Claude to delegate automatically.

Reference: https://code.claude.com/docs/en/sub-agents

## Subagent model selection guide

| Need | Model | Why |
|------|-------|-----|
| Read-heavy exploration, fast grep/glob | Haiku | Cheapest, fast, sufficient for mechanical reads |
| Implementation, synthesis, edge cases | Sonnet | Best balance of quality and cost |
| Hardest reasoning (architecture, security) | Opus | Only when Sonnet is insufficient |
| Adversarial validation | Haiku | Less biased, more "blind" — refuses to confirm |
| Memory distillation | Haiku | Mechanical, well-defined task |
| Planning/PRDs | Sonnet | Needs structure + consistency |
