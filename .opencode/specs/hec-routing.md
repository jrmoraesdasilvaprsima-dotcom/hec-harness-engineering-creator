# Spec: Model Routing

**Status:** `done`
**Slug:** `hec::routing`
**Sprint:** 1
**Created:** 2026-06-02
**Last updated:** 2026-06-02

---

## Objective / Objetivo

Implementar algoritmo de roteamento inteligente que classifica tarefas por categoria e seleciona o melhor modelo baseado em precisão histórica, custo e latência.

## Technical decisions / Decisões técnicas

- **5 categorias**: reasoning, code, creative, simple, analysis — cada uma com pesos diferentes para precisão/custo/latência
- **Score ponderado**: `precisao * pesoPrecisao + (1 - custoRelativo) * pesoCusto + (1 - latenciaRelativa) * pesoLatencia`
- **Fallback**: Se modelo recomendado não está disponível, usa o segundo melhor do ranking
- **Histórico**: Dados históricos boostam o score de modelos já testados

## Acceptance criteria / Critérios de aceite

- [x] Classificação automática de tarefas por keywords
- [x] Score ponderado com pesos por categoria
- [x] Boost histórico baseado em execuções anteriores
- [x] Ranking de top 5 candidatos
- [x] Catálogo de 14 modelos com capacidades (contexto, custo, velocidade)
- [x] Fallback para modelo padrão da categoria

## How to resume / Como retomar

**Current state:** Algoritmo implementado e testado com dados reais e simulados.
**Next step:** Adicionar mais modelos ao catálogo conforme disponibilidade.
**Blockers:** Nenhum.
