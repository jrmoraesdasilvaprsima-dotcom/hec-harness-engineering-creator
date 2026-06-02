# Spec: Metrics & Auto-recording

**Status:** `done`
**Slug:** `hec::metrics`
**Sprint:** 1
**Created:** 2026-06-02
**Last updated:** 2026-06-02

---

## Objective / Objetivo

Sistema de persistência de métricas que registra cada execução de tarefa, mantém agregados por modelo e categoria, e calcula ROI.

## Technical decisions / Decisões técnicas

- **Armazenamento**: JSON local em `metrics/history.json`
- **Estrutura**: `{ tasks: [], models: {}, categories: {}, lastUpdated, version }`
- **Aggregates**: Atualizados inline a cada nova task para consulta O(1)
- **Task ID**: `task_{timestamp}_{random}` para identificação única

## Acceptance criteria / Critérios de aceite

- [x] `metrics.record(task)` persiste tarefa + atualiza agregados
- [x] `metrics.getSummary()` retorna médias gerais
- [x] `metrics.getModelSummary(name)` retorna dados por modelo
- [x] `metrics.getCategorySummary(cat)` retorna dados por categoria
- [x] `metrics.getRecentTasks(20)` retorna últimas tarefas
- [x] Dados sobrevivem a restart do CLI
- [x] Task ID único para cada execução

## How to resume / Como retomar

**Current state:** Módulo funcional e integrado com CLI.
**Next step:** Adicionar compressão/cleanup de dados antigos.
**Blockers:** Nenhum.
