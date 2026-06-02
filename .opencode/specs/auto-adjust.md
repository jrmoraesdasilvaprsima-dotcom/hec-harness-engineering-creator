# HEC Auto-Adjust — `hec::auto-adjust`

> Ajuste automático dos pesos de roteamento baseado em variabilidade histórica.

## State: ✅ Done (2026-06-02)

## Problem

Os pesos de roteamento (precision × cost × latency) são fixos por categoria. Com o uso, algumas categorias podem se beneficiar de pesos diferentes — por exemplo, se todos os modelos têm precisão similar para uma categoria, o peso de precisão deveria ser menor, dando mais importância a custo/latência.

## Solution

### Algoritmo

1. Agrupa tarefas históricas por categoria
2. Para cada categoria com ≥3 tarefas e ≥2 modelos diferentes:
   - Calcula a média de precision, cost e latency **por modelo**
   - Calcula o **coeficiente de variação** (CV = std/média) entre os modelos para cada métrica
   - Se CV de precisão é alto → escolher o modelo certo importa → weight sobe
   - Se CV de precisão é baixo → qualquer modelo serve → weight desce
3. Normaliza os pesos para somar 1, com clamp em [0.05, 0.85]

### Coeficiente de Variação

```
CV = σ / μ
onde σ = desvio padrão amostral, μ = média
```

Valor alto = mais variabilidade = mais peso na decisão.

### Arquitetura

```
lib/autoadjust.js
├── coefficientOfVariation() — CV puro
├── analyzeWeights()     — analisa histórico, recomenda pesos
├── applyWeights()       — persiste em config/routing-weights.json
└── getStatus()          — mostra estado atual dos overrides

lib/routing.js
├── loadExternalWeights()  — lê config/routing-weights.json no load
├── saveExternalWeights()  — persiste weights otimizados
├── DEFAULT_CATEGORIES     — pesos originais (imutáveis)
└── CATEGORIES             — defaults + overrides merged
```

### CLI

```
hec autoadjust            # Mostra análise e recomendações
hec autoadjust --force    # Aplica pesos sem confirmação
hec autoadjust --status   # Mostra estado atual dos pesos
```

## Tests

- `test/autoadjust.test.js` — 23 testes
  - CV computation (5)
  - analyzeWeights (11)
  - applyWeights + getStatus (7)

## Files

| File | Role |
|------|------|
| `lib/autoadjust.js` | Algoritmo de auto-ajuste |
| `config/routing-weights.json` | Pesos persistidos (criado pelo --force) |
| `test/autoadjust.test.js` | Testes |
