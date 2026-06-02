# HEC — Roteamento Inteligente de Modelos

## Estratégia de Roteamento

O HEC classifica tarefas em categorias e roteia para o modelo mais adequado:

| Categoria       | Exemplos                                    | Critério        | Modelo Preferido                  |
| --------------- | ------------------------------------------- | --------------- | --------------------------------- |
| **Raciocínio**  | Matemática, lógica, debugging complexo       | Precisão máxima | Claude Opus 4.5, GPT-5.2, Gemini 3 Pro |
| **Código**      | Geração, refatoração, revisão de código      | Custo-benefício | Claude Sonnet 4.5, GPT-5.1 Codex  |
| **Criatividade**| Escrita, brainstorming, UI/UX                | Latência baixa  | Gemini 2.5 Flash, Haiku 4.5       |
| **Simples**     | Formatação, busca, comandos básicos          | Custo mínimo    | Qwen3 Coder Flash, GPT-5 Mini     |
| **Análise**     | Dados, logs, documentação longa              | Contexto grande | Gemini 2.5 Pro (880k context)     |

## Coleta de Métricas

Para cada interação, o HEC registra:

```json
{
  "taskId": "uuid",
  "category": "code",
  "model": "claude-sonnet-4.5",
  "precision": 0.92,
  "cost": 0.0032,
  "latencyMs": 3842,
  "tokensIn": 1542,
  "tokensOut": 423,
  "timestamp": "2026-06-02T10:30:00Z",
  "passed": true,
  "taskDescription": "Gerar função de validação de email"
}
```

## Algoritmo de Decisão

```
1. Classificar tarefa em categoria
2. Consultar histórico de métricas para a categoria
3. Se não há histórico → usar modelo padrão da categoria
4. Se há histórico → selecionar modelo com melhor score ponderado:
   score = (precisao * 0.5) + ((1 - custo_relativo) * 0.25) + ((1 - latencia_relativa) * 0.25)
5. Registrar resultado ao finalizar
6. Atualizar dashboard
```

## Autoconfiguração

Ao iniciar, o HEC deve:
1. Ler variáveis de ambiente (`.env`)
2. Detectar modelos disponíveis via ProxyPal
3. Verificar conexão com Harness MCP
4. Carregar métricas anteriores
5. Inicializar dashboard
