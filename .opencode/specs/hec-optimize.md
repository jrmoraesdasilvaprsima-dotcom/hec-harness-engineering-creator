# Spec: Self-Improvement & Optimization

**Status:** `done`
**Slug:** `hec::optimize`
**Sprint:** 1
**Created:** 2026-06-02
**Last updated:** 2026-06-02

---

## Objective / Objetivo

Implementar autoaprendizado que analisa métricas históricas e gera recomendações de otimização de roteamento, relatórios de ROI e sugestões de melhoria contínua.

## Technical decisions / Decisões técnicas

- **Score por categoria**: Avalia cada combinação modelo+categoria com pelo menos 3 execuções
- **Recomendações**: Melhor modelo por categoria baseado em score ponderado
- **ROI projetado**: Compara melhor vs pior modelo e estima economia
- **Relatório completo**: Summary + ranking + recomendações + projeção

## Acceptance criteria / Critérios de aceite

- [x] `optimize.getRecommendations()` retorna melhores modelos por categoria
- [x] `optimize.generateReport()` gera relatório completo
- [x] Score considera precisão, custo e latência
- [x] Mínimo de 3 execuções por modelo+categoria para recomendação
- [x] Projeção de ROI com economia estimada
- [x] Ranking de modelos ordenado por precisão

## How to resume / Como retomar

**Current state:** Módulo funcional gerando recomendações e relatórios.
**Next step:** Implementar auto-ajuste de pesos baseado em resultados.
**Blockers:** Nenhum.
