# Padrões do Projeto

> Padrões específicos deste projeto que se provaram eficientes e devem ser seguidos consistentemente.

## Meta-harness Pattern
**Problema que resolve:** Como criar harnesses reutilizáveis sem duplicar configuração
**Implementação:** O HEC é um "harness de harnesses" — ele gera a estrutura de `.opencode/`, skills e configuração para novos projetos
**Exemplo:**
```
hec new meu-harness
# Cria: meu-harness/.opencode/ + skills + instruções
```

## Model Routing Pattern
**Problema que resolve:** Qual modelo usar para cada tarefa
**Implementação:** Classificar tarefa em categoria → consultar histórico → selecionar melhor modelo por score ponderado (precisão × custo × latência)
**Exemplo:**
```
Tarefa: "Refatorar função de login" → Categoria: "código" → Modelo: Claude Sonnet 4.5
```

## Static Dashboard Pattern
**Problema que resolve:** Visualizar métricas sem dependências de runtime
**Implementação:** HTML puro com CSS Grid/Flexbox para layout, dados embutidos via JSON em `<script>`, gráficos com CSS puro (barras, donuts)
**Onde está no código:** `dashboard/index.html` (a criar)
