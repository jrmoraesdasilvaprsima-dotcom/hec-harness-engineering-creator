# RUNBOOK — Plano de contingência do HEC

> **Objetivo:** responder à pergunta de auditoria "se o modelo/gateway cair AGORA, o que
> fazemos e quanto tempo leva para voltar?". Documenta o diagnóstico, o critério de corte e
> os passos de recuperação por modalidade.
> **Complemento de:** fallback automático (G1) e probe `hec modality status`.

---

## 1. Diagnóstico rápido (primeiros 60 segundos)

```bash
cd ~/AppData/Local/hermes/tmp/hec

# 1. Quais modalidades estão online/standby? (probe real, não só lista)
node cli.js modality status

# 2. Quais falhas recentes? (lê metrics/history.json)
node cli.js metrics

# 3. O gateway está de pé?
curl -s -o /dev/null -w "%{http_code}" http://localhost:20128/api/health
# 200 = gateway OK. Qualquer outro = gateway caiu.
```

**Interpretação:**
- `modality status` mostra `⚪ standby` → backend específico daquela modalidade está sem credencial (não é queda, é estado esperado).
- `metrics` mostra muitas falhas recentes (`passed:false`) → problema ativo.
- health do gateway ≠ 200 → o gateway inteiro caiu (afeta todas as modalidades).

---

## 2. Critério de corte (quando trocar de executor)

Troque o executor (`HEC_EXECUTOR_URL`) quando **qualquer** destes for verdadeiro:

1. `health` do gateway ≠ 200 por mais de 2 minutos.
2. `metrics` mostra taxa de sucesso < 50% nas últimas 10 tarefas.
3. Um modelo específico falha 3+ vezes seguidas (o fallback G1 não está resolvendo).

---

## 3. Passo-a-passo de recuperação

### 3.1 Gateway caiu (afeta tudo)

```bash
# Opção A: apontar para outro gateway OpenAI-compatible (ProxyPal, LiteLLM, Portkey, outro 9router)
export HEC_EXECUTOR_URL="http://127.0.0.1:8317/v1"   # ProxyPal
# ou, com lista de fallback (G8):
export HEC_EXECUTOR_URLS='["http://localhost:20128/v1","http://127.0.0.1:8317/v1"]'
export HEC_EXECUTOR_API_KEY="sk-..."

# Confirmar recuperação
node cli.js modality status
```

### 3.2 Uma modalidade específica caiu (ex.: image)

- `node cli.js modality status` → identifica qual está `standby`.
- Se o backend requer credencial (ChatGPT/Gemini/xAI/etc.), reconecte no dashboard do 9router
  (Providers) e rode `modality status` de novo.
- Não há mudança de código — a modalidade volta sozinha quando o backend volta.

### 3.3 Um modelo específico falha (fallback G1 deve resolver)

- O HEC tenta automaticamente a cadeia `[selecionado → candidatos → fallbackModel]`
  (até `HEC_MAX_FALLBACK`, default 3). Não requer ação manual.
- Se TODOS falham, veja `metrics` para o último erro e aplique o corte (seção 2).

---

## 4. SLA alvo

| Fase | Alvo |
|---|---|
| Detectar indisponibilidade | < 60s (via `hec modality status` ou watchdog G7) |
| Desviar para modelo alternativo | < 1s (fallback G1, automático) |
| Trocar de gateway (se gateway caiu) | < 5 min (manual, seção 3.1) |
| Voltar ao modelo primário | automático quando ele volta (sem estado travado) |

---

## 5. Checklist de prontidão (responder em 30s)

- [ ] Sei qual gateway o HEC usa agora (`echo $HEC_EXECUTOR_URL` ou `.env`).
- [ ] Sei o gateway alternativo (segunda opção) e sua URL.
- [ ] Tenho a chave do alternativo em mãos (ou no `.env`).
- [ ] `hec modality status` está rodando e eu sei ler o resultado.
- [ ] Sei que fallback de modelo é automático (G1) e não precisa de mim.

> **Regra de ouro:** se o gateway caiu, a única ação manual é trocar `HEC_EXECUTOR_URL`.
> Tudo o mais (fallback de modelo, reclassificação) é automático.
