# Harness Engineering Creator (HEC) — Contexto do Projeto

## O que é o HEC?

O **Harness Engineering Creator (HEC)** é um meta-harness — um pacote instalável que cria, configura e gerencia outros harnesses para agentes de IA. Ele funciona como um "harness de harnesses", fornecendo:

- **Autoconfiguração**: Detecta o ambiente e configura skills, MCPs e regras automaticamente
- **Autoaprendizado**: Registra métricas de precisão/custo/latência para cada modelo e tarefa
- **Automelhoria**: Otimiza roteamento e parâmetros baseado em histórico de desempenho
- **Roteamento inteligente**: Seleciona o melhor modelo disponível no host para cada tarefa
- **Dashboard de métricas**: Painel HTML estático com precisão, custo, latência e ROI por modelo

## Stack

| Componente    | Tecnologia                          |
| ------------- | ----------------------------------- |
| Runtime       | Node.js 24+, opencode               |
| MCP           | `harness-mcp-v2@latest`             |
| Dashboard     | HTML/CSS/JS estático (sem dependências) |
| Métricas      | JSON local versionado               |
| Skills        | Padrão Agent Skills (opencode)      |

## Estrutura do Projeto

```
hec-harness-engineering-creator/
├── .opencode/            ← Configuração opencode do HEC
│   ├── opencode.json     ← Config principal
│   ├── instructions/     ← Instruções do projeto
│   ├── memory/           ← Memória do projeto
│   └── specs/            ← Especificações das features
├── harness/              ← Harnesses gerados/criados pelo HEC
├── dashboard/            ← Dashboard HTML estático
├── metrics/              ← Dados de métricas (JSON)
├── My_Files/             ← Documentos de referência
├── .env                  ← Chaves de API
└── package.json          ← Dependências do projeto
```

## Princípios

1. **Meta-harness**: HEC cria harnesses, não é um harness em si
2. **Local first**: Tudo roda localmente com opencode
3. **Model-agnostic**: Funciona com qualquer modelo disponível no host
4. **Métricas reais**: Precisão medida, não estimada
5. **Dashboard estático**: Zero dependências de runtime para o painel

## Modelos Disponíveis no Host (ProxyPal)

O host atual tem dezenas de modelos via ProxyPal (http://127.0.0.1:8317/v1):
- Claude Opus 4.5, Sonnet 4.5, Haiku 4.5
- Gemini 2.5 Flash/Pro, 3 Flash/Pro Preview
- GPT-4o, GPT-5, GPT-5.1, GPT-5.2
- Qwen3 Coder Flash/Plus
- E muitos outros

O HEC deve detectar e catalogar esses modelos automaticamente.
