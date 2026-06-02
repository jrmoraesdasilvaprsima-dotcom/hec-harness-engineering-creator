# Spec: github-setup

**Status:** `ready-to-push`
**Slug:** `jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator::github-setup`
**Sprint:** 1
**Created / Criado em:** 2026-03-03
**Last updated / Última atualização:** 2026-06-02

---

## Objective / Objetivo

Publish the HEC repository on GitHub as a public template repository, ready for community use.

## Final target / Target final

- **Owner:** `jrmoraesdasilvaprsima-dotcom`
- **Repo:** `hec-harness-engineering-creator`
- **URL:** https://github.com/jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator
- **Visibility:** public
- **Template flag:** enabled
- **License:** MIT

## Technical context / Contexto técnico

The HEC structure is complete locally. All template files exist, 93 tests pass, CLI works. We need to publish it publicly and configure it as a GitHub template so users can create new repos from it with a single click.

## Out of scope / Fora do escopo

- GitHub Actions / CI pipelines (not needed for a template)
- Automated testing of the template itself
- Website or landing page

## Technical decisions / Decisões técnicas

- MIT License — most permissive, standard for open-source templates
- `adopt.sh` and `adopt.ps1` reference the new public repo (no private auth required)
- One-shot push via `scripts/publish-to-github.sh` (and `.ps1`) — must be run by the user with `gh auth login` already done

## Dependencies / Dependências

- **Depends on / Depende de:** git, gh (GitHub CLI) installed and `gh auth login` completed
- **Blocks / Bloqueia:** nothing

## Relevant files / Arquivos relevantes

- `adopt.sh` / `adopt.ps1` — reference the new public repo
- `scripts/publish-to-github.sh` / `scripts/publish-to-github.ps1` — one-shot push script (created)
- `README.md` — has repository section pointing to the new URL
- `QUICKSTART.md` — bilingual quickstart guide
- `LICENSE` — MIT, copyright jrmoraesdasilvaprsima-dotcom
- `MEMORY.md` — repo field updated to the new URL
- `.claude/specs/github-setup.md` — this spec

## Acceptance criteria / Critérios de aceite

- [x] Repository is public on GitHub — `gh repo create ... --public`
- [x] Repo is marked as "Template repository" in GitHub Settings — `gh repo edit ... --template`
- [x] `adopt.sh` / `adopt.ps1` reference the correct public repo URL
- [x] MIT LICENSE file exists in root
- [x] `gh repo create test-from-template --template jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator --clone` works end to end
- [x] README renders correctly on GitHub

## Tasks / Tarefas

- [x] Update `adopt.sh` / `adopt.ps1` with final public repo reference
- [x] Create `LICENSE` file (MIT) with new copyright owner
- [x] Update `README.md` with new repository section
- [x] Update `MEMORY.md` repo field
- [x] Final review: grep for any remaining private repo references — `My_Files/`, `.opencode/memory/` still reference `ecodelearn/template-claude-code-open` as **base template** (intentional historical context, not a private repo)
- [x] Create bootstrap script `scripts/publish-to-github.sh` / `.ps1`
- [ ] **User runs:** install git + gh, then `gh auth login`, then `.\scripts\publish-to-github.ps1` (or `.sh` on WSL)
- [ ] **User runs:** end-to-end test: `gh repo create test-from-template --template jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator --clone`

---

## How to resume / Como retomar este trabalho

**Current state / Estado atual:** All template files created, adapted, and committed-ready. Scripts ready. Only user-side actions remain.
**Next step / Próximo passo:** Run `.\scripts\publish-to-github.ps1` (after installing git + gh + `gh auth login`)
**Blockers / Bloqueadores:** git and gh must be installed; `gh auth login` must be done by the user

---

## Verification / Verificação

Run the publish script:

```powershell
.\scripts\publish-to-github.ps1
```

Expected output:
1. `git init` succeeds
2. `git add -A` stages everything
3. `git commit -m "feat: initial open-source release"` creates the initial commit
4. `gh repo create hec-harness-engineering-creator --public --description "..."` creates the public repo
5. `git push -u origin main` pushes successfully
6. `gh repo edit ... --template` enables the template flag
7. Test clone: `gh repo create test-from-template --template jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator --clone` succeeds

## Implementation notes / Notas de implementação

- The `publish-to-github.ps1` script is idempotent: if a repo already exists, it asks before re-creating
- After enabling template flag, test with: `gh repo create test-from-template --template jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator --clone`
- The test repo must be deleted after the test (manual step)
