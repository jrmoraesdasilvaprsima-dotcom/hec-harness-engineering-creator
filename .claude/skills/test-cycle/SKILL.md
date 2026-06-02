---
name: test-cycle
description: Runs a TDD red-green-refactor cycle in the validador subagent. Use proactively after safe-edit completes, or to validate an existing change before merge. The subagent runs in an isolated worktree — read-only.
context: fork
agent: validador
argument-hint: "[change to validate, or path to spec]"
---

# Skill: test-cycle

Delegates adversarial validation to the `validador` subagent (Haiku, read-only, worktree). This is the **gate** between implementation and merge.

## When to use

- After `safe-edit` completes a change
- Before merging any branch that touched production code
- When a feature is "done" but you want adversarial eyes
- When a bug fix is ready and you want to confirm it doesn't regress

## What the subagent does

Runs 8 checks in order. For each: PASS / FAIL / N/A with evidence.

1. Spec compliance (every acceptance criterion met)
2. Tests are real assertions, edge cases covered
3. No `lessons.md` errors repeated
4. Consistent with `decisions.md`
5. Follows `MEMORY.md` patterns
6. Edge cases handled (null, empty, boundary, concurrent)
7. Security (input validation, no secrets, no injection)
8. Simplicity (no over-engineering, no premature abstraction)

## Output format (returned to main session)

```
## Validation: [task summary]

### Verdict
PASS / FAIL / PASS WITH CONCERNS

### Spec compliance
- [criterion] — [PASS/FAIL] — [evidence]
- ...

### Tests
- [N] tests run, [N] passed, [N] failed
- Edge case coverage: [good/partial/missing]

### Lessons check
- [lesson] — [REPEATED / not repeated] — [evidence]

### Decisions consistency
- [decision] — [CONSISTENT / CONTRADICTS] — [evidence]

### Critical issues
- [file:line] — [what's wrong] — [fix]

### Concerns
- [file:line] — [what's wrong] — [fix]

### Nits
- [file:line] — [minor]

### Positives
- [what is well done]
```

## After this skill

- **PASS** → orchestrator can merge or commit
- **PASS WITH CONCERNS** → orchestrator decides whether to fix now or later
- **FAIL** → orchestrator invokes `safe-edit` again with the failures as input

## The triangulation principle

`deep-research` (map) → `safe-edit` (write) → `test-cycle` (validate) is the canonical flow. Skipping `test-cycle` is the most common way to ship hallucinations.
