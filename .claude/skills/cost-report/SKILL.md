---
name: cost-report
description: Reads session metrics and archives a one-line cost summary. Use proactively at the end of a long session, after a feature merge, or weekly. Writes a single distilled entry to .claude/memory/ — no raw dumps.
context: fork
agent: arquivista
argument-hint: "[session or feature to summarize]"
---

# Skill: cost-report

Delegates to the `arquivista` subagent (Haiku, project memory) to distill a session's metrics and learnings into a single, useful memory entry.

## When to use

- End of a long session (>30 minutes of work)
- After merging a feature
- When the user explicitly asks "what did we accomplish?"
- When a weekly review is due

If the session was trivial (one short command, no decisions), skip this — arquivista will say nothing is worth writing.

## What the subagent does

1. Reads the current state of `lessons.md`, `decisions.md`, `patterns.md`, `MEMORY.md`
2. Reviews the session highlights provided by the orchestrator
3. Identifies **the one** thing worth keeping (if any)
4. Chooses the bucket: lessons / decisions / patterns / MEMORY
5. Drafts a tight entry (using that file's exact format)
6. Writes or updates the entry

## Output format (returned to main session)

```
## Archived: [bucket]

**Entry:** [one-sentence summary]
**File:** .claude/memory/[file].md
**Action:** appended | updated [existing entry name]

**Entry body:**
[the actual text added or modified]
```

## Boundaries

- Arquivista does **not** review code (that's `code-reviewer`)
- Does **not** validate (that's `validador`)
- Does **not** implement (that's `executor`)
- Its only job: **one tight memory entry** — never more

## When arquivista will refuse to write

- Nothing new was learned
- The "lesson" is already in the docs
- The session was trivial (one command, no decision)
- The pattern was used only once (patterns need ≥2 uses to be patterns)

In all refusal cases, it returns: "Nothing worth archiving." — that is a successful outcome.
