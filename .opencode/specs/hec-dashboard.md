# Spec: Static HTML Dashboard

**Status:** `done`
**Slug:** `hec::dashboard`
**Sprint:** 1
**Created:** 2026-06-02
**Last updated:** 2026-06-02

---

## Objective / Objetivo

Gerar dashboard HTML estático com visualização de métricas de precisão, custo, latência e ROI por modelo e categoria.

## Technical decisions / Decisões técnicas

- **HTML puro**: Zero dependências, sem frameworks, sem build
- **CSS custom properties**: Tema escuro consistente
- **Gráficos CSS**: Barras de progresso com gradientes
- **Geração via Node**: `lib/dashboard.js` lê metrics e gera HTML

## Acceptance criteria / Critérios de aceite

- [x] Status bar com 5 métricas (precisão, custo, latência, tasks, ROI)
- [x] Gráfico de barras com precisão por modelo
- [x] Tabela de desempenho por modelo
- [x] Tabela de categorias com modelo padrão
- [x] Histórico das últimas 20 execuções
- [x] Design responsivo (mobile-friendly)
- [x] Tema escuro consistente

## How to resume / Como retomar

**Current state:** Dashboard gerando HTML completo com dados reais.
**Next step:** Adicionar filtros interativos via JavaScript puro.
**Blockers:** Nenhum.
