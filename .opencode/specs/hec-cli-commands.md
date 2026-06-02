# Spec: CLI Commands

**Status:** `done`
**Slug:** `hec::cli-commands`
**Sprint:** 1
**Created:** 2026-06-02
**Last updated:** 2026-06-02

---

## Objective / Objetivo

Implementar CLI completa do HEC com comandos para executar tarefas com roteamento inteligente, gerenciar harnesses, e visualizar métricas.

## Technical context / Contexto técnico

O CLI foi modularizado em lib/ com separação clara de responsabilidades:
- `lib/metrics.js` — Armazenamento e agregação de métricas
- `lib/routing.js` — Classificação de tarefas e seleção de modelos
- `lib/models.js` — Detecção e benchmark de modelos via ProxyPal
- `lib/dashboard.js` — Geração de dashboard HTML
- `lib/optimize.js` — Recomendações de otimização e relatórios

## Acceptance criteria / Critérios de aceite

- [x] `hec run <descricao>` executa tarefa com roteamento automático
- [x] `hec run --dry-run` mostra modelo sem executar
- [x] `hec run --model <id>` força modelo específico
- [x] `hec model list` cataloga modelos disponíveis
- [x] `hec model test <id>` testa latência de um modelo
- [x] `hec model benchmark` testa todos os modelos
- [x] `hec metrics` exibe métricas agregadas
- [x] `hec new <nome>` cria novo harness
- [x] `hec list` lista harnesses criados
- [x] `hec optimize` recomenda melhores modelos por categoria
- [x] `hec report` gera relatório completo de ROI
- [x] `hec dashboard --generate` regenera HTML
- [x] `hec init` inicializa estrutura do projeto

## How to resume / Como retomar

**Current state:** Comandos implementados e testados. CLI modular em lib/.
**Next step:** Criar testes automatizados para cada módulo.
**Blockers:** Nenhum.
