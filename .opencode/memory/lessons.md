# Lições Aprendidas

> Consulte ANTES de qualquer decisão técnica. Atualize ao descobrir algo relevante.

## O que funcionou

### Template como base — 2026-06-02
**Contexto:** Precisávamos de uma estrutura inicial para o HEC
**Solução:** Usar `ecodelearn/template-claude-code-open` como base e adaptar para opencode
**Por que funciona:** Já vem com skills, specs, memória e estrutura de agentes prontos
**Reutilizável:** Sim — para qualquer novo projeto

### Modularização em lib/ — 2026-06-02
**Contexto:** CLI estava ficando grande com toda lógica em um arquivo
**Solução:** Separar em módulos: metrics.js, routing.js, models.js, dashboard.js, optimize.js
**Por que funciona:** Cada módulo tem responsabilidade única, testável isoladamente
**Reutilizável:** Sim — os módulos podem ser usados independentemente

### Template string vs concatenação em HTML — 2026-06-02
**Contexto:** Dashboard.js usava template literals aninhados com backticks, causando SyntaxError
**Solução:** Usar concatenação com `+` ao invés de template literals para HTML complexo
**Por que funciona:** Evita conflito de backticks aninhados, mais legível para HTML
**Reutilizável:** Sim — sempre usar concatenação para HTML gerado em Node puro

### Roteamento com score ponderado — 2026-06-02
**Contexto:** Precisávamos selecionar o melhor modelo para cada tarefa
**Solução:** Score = precisao*pesoP + (1-custo)*pesoC + (1-latencia)*pesoL, com pesos diferentes por categoria
**Por que funciona:** Permite tuning fino: reasoning prioriza precisão, simple prioriza custo
**Reutilizável:** Sim — algoritmo genérico para qualquer sistema de roteamento

### Harness MCP com stdio — 2026-06-02
**Contexto:** Configurar conexão com Harness.io
**Solução:** Usar `npx -y harness-mcp-v2@latest` com stdio, config via environment variables
**Por que funciona:** Zero configuração de rede, funcionou imediatamente (11 tools, 201 resources, 763ms)
**Reutilizável:** Sim — padrão para qualquer MCP server npm

## O que NÃO funcionou — não repita

### Criar projeto no Harness.io desnecessariamente — 2026-06-02
**Contexto:** Tentativa inicial de criar "Harness Engineering Creator" como projeto na plataforma Harness.io
**Problema:** O HEC é um projeto local gerenciado pelo opencode, não na nuvem
**Solução correta:** Configurar tudo localmente via `.opencode/` — o Harness MCP é apenas uma ferramenta, não o destino
**NUNCA REPITA:** Sempre confirmar se o projeto é local (opencode) ou cloud (Harness.io) ANTES de criar recursos
