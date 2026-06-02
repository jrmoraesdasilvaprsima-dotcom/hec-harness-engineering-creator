# Decisões Arquiteturais

> Registre ANTES de implementar decisões significativas. Consulte antes de refatorar ou propor mudanças.

## HEC é local com opencode — 2026-06-02
**Contexto:** Precisávamos decidir onde o HEC viveria — na plataforma Harness.io ou localmente
**Decisão:** Projeto 100% local, gerenciado pelo opencode, usando Harness MCP como ferramenta
**Alternativas descartadas:**
- Projeto na plataforma Harness.io: Não faz sentido, HEC não é um pipeline CI/CD
- Claude Code: O usuário usa opencode, não Claude Code
**Consequências:** Estrutura `.opencode/` no lugar de `.harness/`; MCP é dependência, não plataforma
**Status:** active

## Template adaptado ao invés de criado do zero — 2026-06-02
**Contexto:** Precisávamos de estrutura inicial para skills, specs, memória
**Decisão:** Baixar `ecodelearn/template-claude-code-open` e adaptar para opencode
**Alternativas descartadas:**
- Criar do zero: Mais trabalho sem necessidade
- Usar template antigravity-kit: Já existe globalmente, skills já carregadas
**Consequências:** Skills do template original em `.claude/` não são usadas (opencode carrega do cache global)
**Status:** active

## Dashboard estático HTML — 2026-06-02
**Contexto:** Precisávamos de um dashboard de métricas sem adicionar dependências
**Decisão:** HTML/CSS/JS puro, sem frameworks, sem build step
**Alternativas descartadas:**
- React/Next.js: Overkill para dashboard local
- Chart.js: Dependência externa desnecessária
**Consequências:** Dashboard zero-dependency, portável, abre em qualquer browser
**Status:** active
