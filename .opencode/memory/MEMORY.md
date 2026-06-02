---
project: harness-engineering-creator
slug: hec
stack: opencode + Harness MCP (harness-mcp-v2@latest)
language: pt-br
---

# HEC — Memória do Projeto

> Meta-harness para criar outros harnesses com autoconfiguração, autoaprendizado,
> roteamento inteligente de modelos e métricas de precisão/custo/latência/ROI.
> Última atualização: 2026-06-02

## Contexto

O Harness Engineering Creator (HEC) é um meta-harness — um pacote instalável que cria,
configura e gerencia outros harnesses para agentes de IA. Ele roda **localmente com opencode**
e usa o **Harness MCP Server** como uma das ferramentas de infraestrutura.

## Stack

- **Runtime:** opencode + Node.js 24+
- **MCP Principal:** `harness-mcp-v2@latest` (11 tools, 201 resource types)
- **Dashboard:** HTML/CSS/JS estático (zero dependências de runtime)
- **Métricas:** JSON local versionado
- **Modelos:** ProxyPal (http://127.0.0.1:8317/v1) — 30+ modelos disponíveis

## Estrutura do Projeto

```
hec-harness-engineering-creator/
├── .opencode/              ← Configuração opencode do HEC
│   ├── opencode.json       ← Config principal (MCP, agents)
│   ├── instructions/       ← Instruções do projeto
│   │   ├── core/           ← Contexto geral + roteamento
│   │   └── workflows/      ← Workflows HEC
│   ├── memory/             ← Memória persistente
│   └── specs/              ← Especificações (6 specs concluídas)
├── lib/                    ← Módulos do HEC
│   ├── metrics.js          ← Métricas e persistência
│   ├── routing.js          ← Classificação + seleção de modelos
│   ├── models.js           ← Detecção e benchmark de modelos
│   ├── dashboard.js        ← Geração de dashboard HTML
│   └── optimize.js         ← Recomendações e relatórios
├── dashboard/              ← Dashboard HTML estático
│   └── index.html          ← Painel de métricas (gerado)
├── metrics/                ← Dados de métricas JSON
│   └── history.json        ← Histórico de execuções
├── harness/                ← Harnesses gerados pelo HEC
│   └── meu-primeiro-harness/ ← Exemplo criado
├── scripts/                ← Scripts auxiliares
│   └── seed-test-data.js   ← Dados de teste
├── cli.js                  ← CLI principal do HEC (14 comandos)
├── .env                    ← Chaves de API
├── .env.example            ← Template de variáveis
├── package.json            ← Dependências do projeto
├── AGENTS.md               ← Instruções para agentes de IA
├── README.md               ← Documentação
└── My_Files/               ← Documentos de referência
```

## Status Atual

| Fase                | Status     | Observação                              |
| ------------------- | ---------- | --------------------------------------- |
| Template base       | ✅ Completo | `ecodelearn/template-claude-code-open` baixado |
| Harness MCP         | ✅ OK       | 11 tools, 201 resources, org `default`  |
| `.opencode/`        | ✅ Criado   | Config, instruções, memória, specs      |
| CLI do HEC          | ✅ Completo | 14 comandos (run, model, metrics, new, etc) |
| Roteamento          | ✅ Completo | 5 categorias, 14 modelos, score ponderado |
| Métricas            | ✅ Completo | Persistência JSON + agregados automáticos |
| Dashboard           | ✅ Completo | HTML estático com dados reais            |
| Autoaprendizado     | ✅ Completo | Recomendações + relatório de ROI         |
| Projeto Harness.io  | ❌ Cancelado| É local com opencode, não cloud         |

## Regras não-negociáveis

- NUNCA commitar `HARNESS_API_KEY` ou `.env` com secrets reais
- Dashboard DEVE ser HTML puro (sem frameworks, sem build)
- Métricas DEVEM ser persistidas em JSON
- Roteamento DEVE ter fallback se modelo não estiver disponível
