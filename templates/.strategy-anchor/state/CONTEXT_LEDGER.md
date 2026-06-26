# CONTEXT LEDGER — livro-razão append-only

> Cada mudança relevante de contexto/estado vira uma linha aqui. Append-only: nunca edite linhas antigas. Formato: data | tipo | resumo | arquivos tocados.

| Data | Tipo | Resumo | Arquivos |
|---|---|---|---|
| (install) | INSTALL | Strategy Anchor OS instalado. Fase 0. | toda a estrutura .strategy-anchor/ |

## Turn Receipts

> Prova de captura por turno. Todo turno estratégico (decisão / hipótese / evidência /
> mudança de direção) termina com um Turn Receipt aqui ou em `audits/AUDIT_LOG.md`. O
> `turn_id` vem do contexto injetado no início do turno ("registre `TURN_ID=<id>`..."). O
> hook `Stop` falha fechado se faltar. Formato do recibo:
>
> ```
> ## Turn Receipt — T-xxxxx-yyyy
> - Timestamp: 2026-06-25T14:00:00Z
> - Classification: decision | hypothesis | evidence | direction-change | nochange
> - Prompt summary: <resumo curto do pedido>
> - Files updated: DECISION_LOG.md, adr/ADR-7.md, STATE.md
> - State delta: <o que mudou, 1 linha>
> - Linked: D-7 / H-3 / R-4
> - No-change reason: <só para nochange>
> ```
>
> Alternativa aceita pelo gate: uma linha com o token `TURN_ID=<id>` (ex.: numa linha de
> tabela do `audits/AUDIT_LOG.md`). mtime (tocar arquivo) NÃO conta como receipt.
