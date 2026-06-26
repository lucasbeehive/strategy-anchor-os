---
description: Carrega o contexto a partir dos arquivos (Fase 1) e reconstrói o entendimento.
---

Reconstrua o estado SOMENTE a partir dos arquivos canônicos (a conversa não conta). Leia, nesta ordem:

1. `.strategy-anchor/state/STATE.md`
2. `.strategy-anchor/state/CURRENT_PHASE.md`
3. `.strategy-anchor/state/CONTEXT_LEDGER.md`
4. `.strategy-anchor/decisions/DECISION_LOG.md` (e os ADRs `accepted` em `decisions/adr/`)
5. `.strategy-anchor/hypotheses/HYPOTHESES.md`, `RULES.md`, `REJECTED.md`
6. `.strategy-anchor/research/RESEARCH_INDEX.md`
7. `.strategy-anchor/execution/NEXT_ACTIONS.md`
8. `.strategy-anchor/handoffs/HANDOFF.md`

Antes de resumir, rode `node .strategy-anchor/tests/validate.js`. Se der exit 2 (FAIL-CLOSED), ou se um arquivo canônico estiver AUSENTE/ilegível: **pare**, avise qual invariante quebrou e aponte o anchor-doctor. Não reconstrua um estado parcial sobre arquivos quebrados — o estado não pode ser provado.

Com o estado válido, produza um resumo fiel (sem inventar): fase atual, problema/mandato, decisões vigentes, decisões substituídas, hipóteses abertas, hipóteses rejeitadas, regras vigentes, próximo passo, e o que não pode ser esquecido. Para um campo sem dado nos arquivos (mas com os arquivos íntegros), diga "não registrado" em vez de adivinhar.
