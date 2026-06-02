# Harness Engineering Creator (HEC)

> **Meta-harness** para criar outros harnesses com autoconfiguração, autoaprendizado,
> roteamento inteligente de modelos e métricas de precisão/custo/latência/ROI.
>
> Projeto local gerenciado pelo **opencode** com **Harness MCP Server** integrado.

## Repositório

- **Owner:** [jrmoraesdasilvaprsima-dotcom](https://github.com/jrmoraesdasilvaprsima-dotcom)
- **Repo:** [hec-harness-engineering-creator](https://github.com/jrmoraesdasilvaprsima-dotcom/hec-harness-engineering-creator)
- **Template base:** [ecodelearn/template-claude-code-open](https://github.com/ecodelearn/template-claude-code-open)

## O que é o HEC?

O **Harness Engineering Creator (HEC)** é um meta-harness — um pacote instalável que cria, configura e gerencia outros harnesses para agentes de IA. Ele funciona como um "harness de harnesses".

### Funcionalidades Principais

- **🤖 Roteamento Inteligente** — Seleciona o melhor modelo entre dezenas disponíveis (Claude, Gemini, GPT, Qwen) baseado em precisão, custo e latência
- **📊 Dashboard de Métricas** — Painel HTML estático com precisão, custo, latência e ROI por modelo
- **🧠 Autoaprendizado** — Registra métricas de cada execução e otimiza roteamento automaticamente
- **⚡ Autoconfiguração** — Detecta ambiente, configura skills e MCPs automaticamente
- **🔧 Criação de Harnesses** — Gera novos projetos harness com estrutura completa via `hec new`

### Stack

| Componente | Tecnologia |
|---|---|
| Runtime | opencode + Node.js 24+ |
| MCP Principal | `harness-mcp-v2@latest` (11 tools, 201 resources) |
| Modelos | ProxyPal (30+ modelos: Claude, Gemini, GPT, Qwen) |
| Dashboard | HTML/CSS/JS estático (zero dependências) |
| Métricas | JSON local versionado |

## Pré-requisitos

1. Node.js 18+
2. [opencode](https://opencode.ai) instalado
3. Uma [Harness API Key](https://developer.harness.io/docs/platform/automation/api/api-quickstart/) (formato: `pat.<accountId>.<tokenId>.<secret>`)
4. ProxyPal rodando em `http://127.0.0.1:8317` (para roteamento de modelos)

## Instalação

```bash
# Clone o repositório
cd hec-harness-engineering-creator

# Configure sua API key
cp .env.example .env
# Edite .env com sua HARNESS_API_KEY e outros tokens

# Inicialize o HEC
node cli.js init

# Abra o dashboard
node cli.js dashboard
```

### Configuração da API Key

```bash
# Opção 1: Via .env (recomendado)
HARNESS_API_KEY=pat.xxx.xxx.xxx

# Opção 2: Via variável de ambiente
export HARNESS_API_KEY=pat.xxx.xxx.xxx
```

## Ferramentas Disponíveis

| Ferramenta | O que faz |
|------------|-----------|
| `harness_describe` | Descobrir tipos de recurso e operações |
| `harness_list` | Listar recursos (pipelines, serviços, flags, etc.) |
| `harness_get` | Obter um recurso por ID |
| `harness_create` | Criar recursos (inline ou Git) |
| `harness_update` | Atualizar recursos existentes |
| `harness_delete` | Deletar recursos |
| `harness_execute` | Executar pipelines, toggles, sincronizações |
| `harness_search` | Buscar em todos os tipos de recurso |
| `harness_diagnose` | Diagnosticar execuções, conectores, delegates |
| `harness_status` | Dashboard de saúde do projeto |

## Uso com opencode

```bash
# Iniciar sessão na raiz do HEC
opencode .

# Comandos HEC via CLI
node cli.js help          # Mostra ajuda
node cli.js init          # Inicializa estrutura
node cli.js dashboard     # Abre dashboard no navegador
node cli.js metrics       # Mostra métricas no terminal
node cli.js new meu-harness  # Cria novo harness
node cli.js list          # Lista harnesses criados
```

### Roteamento Inteligente de Modelos

O HEC classifica tarefas em categorias e seleciona o melhor modelo automaticamente:

| Categoria | Exemplos | Modelo Preferido | Critério |
|---|---|---|---|
| Raciocínio | Matemática, debugging | Claude Opus 4.5, GPT-5.2 | Precisão máxima |
| Código | Geração, refatoração | Claude Sonnet 4.5, GPT-5.1 | Custo-benefício |
| Criatividade | Escrita, brainstorming | Gemini 2.5 Flash, Haiku 4.5 | Latência baixa |
| Simples | Formatação, comandos | Qwen3 Flash, GPT-5 Mini | Custo mínimo |
| Análise | Dados, logs longos | Gemini 2.5 Pro (880k ctx) | Contexto grande |

## Estrutura do Projeto

```
hec-harness-engineering-creator/
├── .opencode/              ← Configuração opencode do HEC
│   ├── opencode.json       ← Config principal (MCP, agents, instruções)
│   ├── instructions/       ← Instruções de contexto do projeto
│   │   ├── core/           ←  Contexto geral + roteamento
│   │   └── workflows/      ←  Workflows HEC
│   ├── memory/             ← Memória persistente
│   └── specs/              ← Especificações das features
├── dashboard/              ← Dashboard HTML estático
│   └── index.html          ← Painel de métricas (abrir no navegador)
├── metrics/                ← Dados de métricas JSON
│   └── history.json
├── harness/                ← Harnesses gerados pelo HEC
├── cli.js                  ← CLI principal do HEC
├── .env                    ← Chaves de API
├── .env.example            ← Template de variáveis
├── package.json
├── AGENTS.md               ← Instruções para agentes de IA
├── CLAUDE.md               ← Espelho do AGENTS.md para Claude Code
└── README.md               ← Este arquivo
```

## Variáveis de Ambiente

| Variável | Obrigatório | Padrão | Descrição |
|----------|-------------|--------|-----------|
| `HARNESS_API_KEY` | Sim | — | Token PAT ou SAT Harness |
| `HARNESS_ACCOUNT_ID` | Não | (do token) | Identificador da conta |
| `HARNESS_ORG` | Não | — | Org ID padrão |
| `HARNESS_PROJECT` | Não | — | Project ID padrão |
| `CONTEXT7_API_KEY` | Não | — | API key para busca em docs |
| `WEB_SEARCH_PRIME_TOKEN` | Não | — | Token para busca na web |

## Licença

**WTFPL v2** — DO WHAT THE FUCK YOU WANT TO PUBLIC LICENSE.
