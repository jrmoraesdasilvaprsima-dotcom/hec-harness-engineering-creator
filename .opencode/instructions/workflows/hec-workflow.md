# HEC — Workflow Principal

## Ciclo de Vida do HEC

### Fase 1: Inicialização
```bash
# 1. Carregar configuração
opencode .               # Iniciar na raiz do projeto

# 2. Verificar ambiente
#    - .env existe?
#    - Harness MCP conecta?
#    - Modelos disponíveis?
```

### Fase 2: Criar um Novo Harness
```
1. hec new <harness-name>     → Cria estrutura de harness
2. hec configure              → Detecta e configura ambiente
3. hec skill add <skill-name> → Adiciona skill ao harness
4. hec build                  → Gera dashboard + métricas
```

### Fase 3: Executar e Medir
```
1. hec run <task>             → Executa tarefa com roteamento inteligente
2. hec metrics                → Mostra métricas acumuladas
3. hec dashboard              → Abre dashboard HTML
```

### Fase 4: Melhorar
```
1. hec optimize               → Otimiza roteamento baseado em histórico
2. hec learn                  → Processa métricas e ajusta parâmetros
3. hec report                 → Gera relatório de ROI
```

## Comandos HEC

| Comando             | Descrição                                  |
| ------------------- | ------------------------------------------ |
| `hec init`          | Inicializa HEC no diretório atual          |
| `hec new <name>`    | Cria novo harness                          |
| `hec list`          | Lista harnesses criados                    |
| `hec run <task>`    | Executa tarefa com roteamento inteligente  |
| `hec metrics`       | Exibe métricas de precisão/custo/latência  |
| `hec dashboard`     | Gera/atualiza dashboard HTML               |
| `hec optimize`      | Otimiza parâmetros de roteamento           |
| `hec report`        | Gera relatório de ROI                      |
| `hec model list`    | Lista modelos disponíveis no host          |
| `hec model test`    | Testa todos os modelos num benchmark       |

## Verificação Pré-Entrega

- [ ] Harness MCP está configurado e conectando
- [ ] `.env` tem as chaves necessárias
- [ ] Dashboard HTML é gerado sem erros
- [ ] Métricas são persistidas em JSON
- [ ] Roteamento funciona com fallback
- [ ] Todos os modelos disponíveis são detectados
