# Quickstart — Harness Engineering

> 5 minutos para começar a usar o Harness MCP Server com Claude Code.

## Pré-requisitos

- Node.js 18+
- Harness API Key ([criar em app.harness.io](https://developer.harness.io/docs/platform/automation/api/api-quickstart/))
- Claude Code, Cursor, Windsurf ou Antigravity IDE

## Passo 1 — Configure a API Key

```bash
cp .env.example .env
# Edite .env e coloque sua HARNESS_API_KEY
```

## Passo 2 — Inicie o Claude Code

```bash
claude
```

Na primeira execução, Claude detecta o template e inicializa a memória do projeto automaticamente.

## Passo 3 — Teste a integração

```bash
"Liste os pipelines disponíveis no meu projeto"
```

O Claude usará `harness_list(resource_type="pipeline")` para consultar a plataforma Harness.

## Comandos úteis

| Comando | Descrição |
|---------|-----------|
| `/spec-create [feature]` | Criar especificação para nova feature |
| `/bugfix [descrição]` | Iniciar triagem de bug (TDD) |
| `/commit` | Criar commit com mensagem formatada |
| `/project-seal` | Finalizar configuração inicial no git |

## Próximos passos

- [Leia a documentação do Harness MCP](https://github.com/harness/mcp-server)
- [Configure pipelines CI/CD](https://developer.harness.io)
- [Adicione mais ferramentas MCP](https://modelcontextprotocol.io)
