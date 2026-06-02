# Skills available

Invoke directly with `/skill-name` or let Claude invoke automatically when relevant (unless `disable-model-invocation: true`).

## Lifecycle skills (auto-invocable)

| Skill | Directory | When to use |
|-------|-----------|-------------|
| `/project-init` | `project-init/` | First session — new blank project |
| `/project-seal` | `project-seal/` | After project-init + first spec — commits setup and seals the template |
| `/project-adopt` | `project-adopt/` | Existing project receiving the structure for the first time |
| `/spec-create` | `spec-create/` | Start a new feature or phase |
| `/bugfix` | `bugfix/` | Bug report — systematic triage until verified fix |
| `/pr-review` | `pr-review/` | Before opening or reviewing a PR |
| `/commit` | `commit/` | Format and validate commit message |
| `/publish-pattern` | `publish-pattern/` | Publish reusable patterns to global-index |
| `/deploy` | `deploy/` | Before any deploy |

## Multi-agent skills (4 with `context: fork` + 1 in-main)

These run in isolated subagents to keep the main session context clean.

| Skill | Directory | Agent used | When to use |
|-------|-----------|-----------|-------------|
| `/deep-research` | `deep-research/` | `Explore` (Haiku, read-only) | Multi-file research, codebase mapping |
| `/safe-edit` | `safe-edit/` | `executor` (Sonnet, write) | Scoped code change with verification |
| `/test-cycle` | `test-cycle/` | `validador` (Haiku, adversarial) | Validate before merge — TDD gate |
| `/cost-report` | `cost-report/` | `arquivista` (Haiku, project memory) | Distill session learnings into memory |
| `/trigger-guide` | `trigger-guide/` | (runs in main session) | When to delegate based on context % |

## Forge skills (user-only invocation)

| Skill | Directory | When to use |
|-------|-----------|-------------|
| `/create-harness` | `create-harness/` | Create a new harness engineering — asks 7 mandatory questions first via `question` tool. **`disable-model-invocation: true`** — only you can trigger it. |

## Structure

Each skill is a directory with `SKILL.md` as the entrypoint:

```
.claude/skills/<skill-name>/
├── SKILL.md        ← instructions + YAML frontmatter (required)
├── examples/       ← example outputs (optional)
└── scripts/        ← scripts Claude can execute (optional)
```

## Frontmatter fields (in SKILL.md)

| Field | Description |
|-------|-------------|
| `name` | Slash-command name (e.g. `deploy` → `/deploy`) |
| `description` | What the skill does — Claude uses this to decide when to apply it |
| `disable-model-invocation` | `true` = only you can invoke it (Claude won't auto-trigger) |
| `allowed-tools` | Tools Claude can use without asking permission when skill is active |
| `model` | Model override for this skill |
| `context: fork` | Run in an isolated subagent context |
| `agent` | Which subagent to use (when `context: fork` is set) |
| `argument-hint` | Hint shown during autocomplete (e.g. `[feature-name]`) |

## How to invoke

```
/project-init
/spec-create user-authentication
/bugfix checkout page crashes on mobile
/deploy staging
/deep-research how does the auth flow work
/safe-edit add e-mail validation to signup form
/test-cycle validate the e-mail change
/cost-report summarize today's session
/trigger-guide
/create-harness
```

## How to add a new skill

```bash
mkdir -p .claude/skills/my-skill
# Create SKILL.md with frontmatter + instructions
```

Reference: https://code.claude.com/docs/en/skills

## When to use `context: fork`

Use `context: fork` + `agent: <name>` when the skill is **verbose** (returns lots of output that would otherwise pollute the main session) and the result can be summarized. Examples:
- Reading many files (use `Explore`)
- Implementing multi-file changes (use `executor`)
- Running test suites (use `validador`)
- Writing to memory (use `arquivista`)

Do NOT use `context: fork` when the skill needs to interact with the user (e.g., `question` tool) — that must run in the main session.
