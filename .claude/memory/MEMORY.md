---
project: harness-engineering
repo: https://github.com/jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator
stack: Harness MCP Server (harness-mcp-v2@latest)
language: pt-br
---

# Harness Engineering — Memória do Projeto

> Template Claude Code com servidor MCP Harness Engineering pré-configurado.
> Gerencie pipelines CI/CD, deploys, feature flags, custos de nuvem e mais via IA.
> Última atualização: 2026-06-02

## Contexto

Este projeto fornece um template Claude Code com o servidor MCP Harness Engineering (`harness-mcp-v2`) já configurado. O servidor dá acesso completo à plataforma Harness.io através de 11 ferramentas MCP e 202 tipos de recurso.

## Stack

- **MCP Server:** `harness-mcp-v2@latest` (npm)
- **Transporte:** stdio (padrão) ou HTTP
- **Runtime:** Node.js 18+
- **Config:** Variáveis de ambiente via `.env`

## Regras não-negociáveis

- NUNCA commitar `HARNESS_API_KEY` ou `.env` com secrets reais
- Usar `.env.example` como template — nunca valores reais
- **PROTOCOLO DE FORJA (forge-protocol):** antes de criar uma nova "harness engineering", é OBRIGATÓRIO usar a skill `/create-harness`, que faz 7 perguntas via `question` tool. **NUNCA** criar uma nova pasta `harness-engineering/[slug]/` sem antes ter as 7 respostas. O agente `harness-forge` recusa agir sem elas. Localização canônica: `hec-harness-engineering-creator/harness-engineering/[slug]/`.

## Integrações ativas

- Harness MCP Server (11 tools)
- Claude Code template system (skills, agents, hooks)
- Multi-agent strategy (6 sub-agentes em standby + 5 skills isoláveis)
- Forge protocol (criação de novas harnesses via question tool)

## Sub-agentes disponíveis (7)

| Agente | Modelo | Papel | Quando usar |
|--------|--------|-------|-------------|
| `planner` | Sonnet | Arquiteto de software | Antes de implementar feature não-trivial |
| `code-reviewer` | Sonnet | Revisor adversarial read-only | Depois de escrever/modificar código |
| `researcher` | Haiku | Explorador read-only com memória | Ao explorar área desconhecida do codebase |
| `executor` | Sonnet | Implementador com escrita | Quando a mudança é escopada e clara |
| `validador` | Haiku | Validador adversarial (worktree) | Antes de merge — checa spec, testes, lições |
| `arquivista` | Haiku | Destilador de memória | No fim de sessão, depois de feature merge |
| `harness-forge` | Sonnet | Criador de novas harnesses | Após `/create-harness` coletar 7 respostas |

## Ferramentas Harness

| Ferramenta | Finalidade |
|------------|-----------|
| `harness_describe` | Descobrir tipos de recurso disponíveis |
| `harness_list` | Listar recursos com filtros |
| `harness_get` | Obter recurso por ID |
| `harness_create` | Criar recursos |
| `harness_update` | Atualizar recursos |
| `harness_delete` | Deletar recursos |
| `harness_execute` | Executar ações (pipelines, flags) |
| `harness_search` | Buscar em múltiplos tipos |
| `harness_diagnose` | Diagnosticar pipelines/conectores |
| `harness_status` | Dashboard de saúde do projeto |
