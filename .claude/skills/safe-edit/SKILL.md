---
name: safe-edit
description: Performs a code change in the executor subagent with strict scope. Use proactively when the implementation is clear and the orchestrator wants to keep the edit isolated from the main session. Returns the diff and verification evidence.
context: fork
agent: executor
argument-hint: "[scoped change to make]"
---

# Skill: safe-edit

Delegates a code change to the `executor` subagent. The orchestrator provides the scope; the executor implements and returns evidence.

## When to use

- A spec has been approved and you have a clear change to make
- A bug has a clear repro and a clear fix
- A refactor has a target end state
- The main session is at >50% context and the change is verbose

If the change is ambiguous, invoke `planner` first — the executor refuses ambiguous tasks.

## What the subagent does

1. Reads `MEMORY.md`, `decisions.md`, `lessons.md`, the relevant spec
2. Implements the minimal change — no drive-by refactors
3. Runs the test suite (or specific tests) to verify
4. Returns the diff, commands run, and verification evidence

## Output format (returned to main session)

```
## Executed: [task summary]

### Files changed
- `path/to/file.ts:42` — [what changed]
- `path/to/test.ts:18` — [new test]

### Commands run
- `npm test` — passed (N tests)
- `npm run build` — passed

### Verification
- [How I know it works — concrete evidence]

### Concerns
- [Anything the orchestrator should know, or "none"]
```

## After this skill

The orchestrator should typically:
1. Run `test-cycle` (validates in a worktree)
2. If pass, merge or commit
3. If a new pattern emerged, invoke `arquivista` to record it

## Refusal conditions (executor will return without doing the work)

- Task is ambiguous ("improve the code")
- Change affects 10+ files without a plan
- No way to verify the change worked
- A documented `lessons.md` error is about to be repeated (executor will warn)
