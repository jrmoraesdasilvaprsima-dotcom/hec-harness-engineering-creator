# HEC — Dashboard de Métricas

## Estrutura do Dashboard

O dashboard é um arquivo HTML estático auto-contido (`dashboard/index.html`) com:

### Seção 1: Visão Geral
- Cards com métricas agregadas:
  - Precisão média geral
  - Custo total acumulado
  - Latência média
  - ROI estimado

### Seção 2: Por Modelo
- Tabela comparativa:
  - Modelo | Precisão | Custo médio | Latência média | Tasks | ROI

### Seção 3: Por Categoria
- Gráfico de barras (CSS puro) mostrando:
  - Precisão por categoria (raciocínio, código, criatividade, simples, análise)

### Seção 4: Histórico
- Timeline das últimas execuções
- Filtro por modelo e categoria

### Seção 5: Recomendações
- Qual modelo usar para cada categoria
- Custo estimado por tarefa

## Dados

Os dados são armazenados em `metrics/history.json` e o dashboard lê desse arquivo para se auto-gerar.

## Geração

```bash
hec dashboard --open    # Gera e abre no navegador
hec dashboard --export  # Gera versão standalone
```
