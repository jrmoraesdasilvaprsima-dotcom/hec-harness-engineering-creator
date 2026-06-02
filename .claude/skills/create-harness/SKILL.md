---
name: create-harness
description: Creates a new harness engineering from the HEC template. Use ONLY when the user explicitly asks to create a new harness — never auto-invoke. First action is ALWAYS to ask the 7 mandatory questions via the question tool before creating any file.
disable-model-invocation: true
argument-hint: "(no arguments — skill asks the questions itself)"
---

# Skill: create-harness

> ⚠️ **PROTOCOLO INEGOCIÁVEL** — Defina em `.claude/specs/forge-protocol.md`.
> Esta skill **NUNCA** cria arquivos antes de receber as 7 respostas do `question` tool.
> Se você for um agente invocando esta skill: PARE. Volte para o orquestrador. Ele vai usar o question tool.

## Purpose

Create a new "harness engineering" (sub-produto gerado pelo HEC) na localização canônica `hec-harness-engineering-creator/harness-engineering/[slug]/`.

A skill é **separada em duas fases**:

### Fase 1 — Question (VOCÊ ESTÁ AQUI, no orquestrador)

Antes de qualquer `Write`, `Bash`, ou `Edit`, use a ferramenta `question` para fazer as 7 perguntas abaixo. **NÃO PULE NENHUMA.** O usuário pode escolher "Other" em qualquer uma para resposta livre.

#### As 7 perguntas (use EXATAMENTE estes textos)

1. **Nome (slug) da nova harness**
   - Pergunta: "Qual o NOME (slug) da nova harness engineering que vamos criar? Use kebab-case, sem espaços. Ex: 'harness-data-pipeline', 'harness-react-app', 'harness-cli-tools'."
   - Header: "Nome da nova harness"
   - Opções sugeridas: "Definir agora (resposta livre)" / "harness-multi-agent" / "harness-orchestrator" / "Outro contexto (especificar)"

2. **Tipo de projeto**
   - Pergunta: "Qual o TIPO da nova harness engineering?"
   - Header: "Tipo de projeto"
   - Opções: "Template reutilizável (Recommended)" / "Library / framework compartilhável" / "Projeto específico de aplicação" / "Variação / fork do HEC atual"

3. **Localização da pasta**
   - Pergunta: "Onde a pasta será CRIADA? (A localização canônica é `hec-harness-engineering-creator/harness-engineering/[slug]/`, mas você pode overridear.)"
   - Header: "Localização da pasta"
   - Opções: "Canônica: harness-engineering/[slug]/ dentro do HEC (Recommended)" / "Pasta-irmã: OneDrive/.../Antigravity/[slug]/" / "Repo separado no GitHub" / "Outro (especificar)"

4. **Objetivo principal**
   - Pergunta: "Qual o OBJETIVO principal (1 frase clara do valor gerado)?"
   - Header: "Objetivo principal"
   - Opções: "Definir agora (resposta livre)" / "Orquestrar times de sub-agentes para tarefas complexas" / "Reduzir alucinação em 90%+ via triangulação" / "Reduzir custo de tokens em 50%+ via isolamento"

5. **Stack inicial** (multi-seleção, `multiple: true`)
   - Pergunta: "Qual a STACK inicial? (multi-seleção)"
   - Header: "Stack inicial"
   - Opções: "Node.js + TypeScript (igual ao HEC)" / "Python (3.11+)" / "Rust" / "Multi-stack (definir quais)"

6. **Componentes iniciais** (multi-seleção, `multiple: true`)
   - Pergunta: "Que COMPONENTES iniciais devem ser incluídos? (multi-seleção)"
   - Header: "Componentes iniciais"
   - Opções: "Os 6 agentes: planner, code-reviewer, researcher, executor, validador, arquivista" / "As 5 skills com context: fork: deep-research, safe-edit, test-cycle, cost-report, trigger-guide" / "As 9 skills base: project-init, spec-create, bugfix, pr-review, commit, deploy, etc." / "Estrutura memory/: MEMORY.md, lessons.md, decisions.md, patterns.md" / "Scripts de bootstrap: adopt.sh, adopt.ps1, publish-to-github.*" / "MCP server (qual? Harness, GitHub, filesystem, outro)"

7. **Publicação GitHub** (multi-seleção, `multiple: true`)
   - Pergunta: "Qual o STATUS do GitHub / publicação?"
   - Header: "Publicação GitHub"
   - Opções: "Privado por enquanto, decido publicação depois" / "Público no seu GitHub (jrmoraesdasilvaprsima-dotcom) como template" / "Público em outra org / conta (especificar)" / "MIT license (igual ao HEC)"

### Fase 2 — Delegação ao `harness-forge` (orquestrador faz)

Após receber as 7 respostas, **delegue ao agente `harness-forge`** via Task tool:

```
Use the harness-forge agent to create a new harness engineering with these answers:
1. Name (slug): [resposta 1]
2. Type: [resposta 2]
3. Location: [resposta 3]
4. Objective: [resposta 4]
5. Stack: [resposta 5]
6. Initial components: [resposta 6]
7. GitHub publication: [resposta 7]
```

O `harness-forge` vai:
- Validar que as 7 respostas estão completas
- Criar a estrutura de pastas em `harness-engineering/[slug]/`
- Copiar/adaptar os componentes selecionados
- Inicializar `MEMORY.md` específico da nova harness
- Reportar de volta o que foi criado

## Refusal conditions

Se o orquestrador tentar usar esta skill sem ter feito o question primeiro (ex: invocou `harness-forge` direto), a skill NÃO deve ser pulada — o `harness-forge` vai recusar e pedir o question.

## Why this protocol exists

Documentado em `.claude/specs/forge-protocol.md`. Razão principal: **criar arquivos é irreversível** (especialmente em OneDrive + Windows, onde mover depois dá trabalho, ver `lessons.md > Renomear pasta sob OneDrive exige esvaziar primeiro`). Perguntar antes é 10x mais barato que desfazer depois.
