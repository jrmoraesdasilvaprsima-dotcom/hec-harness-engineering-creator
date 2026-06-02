---
name: deep-research
description: Runs a deep, multi-file research task in an isolated subagent. Use proactively when a question requires reading many files, scanning logs, or mapping an unfamiliar codebase area. Keeps the main session context clean.
context: fork
agent: Explore
argument-hint: "[question or area to investigate]"
---

# Skill: deep-research

Runs research in the `Explore` subagent (Haiku, read-only) so the main session context stays clean. The subagent returns only a summary.

## When to use

- "Where is X used in the codebase?"
- "How does the auth flow work?"
- "Map all places that touch the database"
- "Find references to deprecated API Y"
- "Read the last 100 lines of build.log and explain the error"

If the question is small (1-2 files), read it directly — this skill is overkill for small tasks.

## What the subagent does

1. Reads the relevant files, runs grep/glob, and follows imports
2. Builds a complete picture of the question
3. Returns a **summary** (1-2k tokens), not raw content
4. Cites `file:line` for every claim
5. Skips CLAUDE.md and git status (Explore default — keeps it fast)

## Output format (returned to main session)

```
## Research: [question]

### Direct answer
[1-2 sentences]

### Evidence
- `path/to/file.ts:42` — [what it shows]
- `path/to/another.ts:18` — [what it shows]

### Structure map (if requested or helpful)
[Brief map of the relevant code area]

### Documentation suggestion
- [If something should be added to lessons.md / decisions.md / patterns.md, mention it]
```

## Throttling

- If the question requires reading >20 files, the subagent will be slower than a direct read
- In that case, break the question into 2-3 narrower `deep-research` calls in parallel
- Do NOT do 5+ parallel deep-research calls — coordination overhead > speedup
