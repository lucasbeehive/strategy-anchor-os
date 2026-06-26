---
description: Marca o turno atual como exploratório / sem mudança de estado, liberando o Turn Update Gate. NUNCA use para decisão, hipótese, evidência ou mudança de direção.
---

Use este comando SÓ quando o prompt do usuário realmente não exigir nenhuma mudança de estado: pergunta exploratória pura, comando técnico, leitura, confirmação trivial.

NÃO use se o turno envolveu (ou deveria ter envolvido):
- decisão (vai para ADR + DECISION_LOG)
- hipótese (vai para HYPOTHESES.md)
- evidência/pesquisa (vai para RESEARCH_INDEX.md)
- mudança de direção (vai para DRIFT_LOG + possível ADR)
- contexto novo relevante (vai para STATE.md / CONTEXT_LEDGER.md)
- próximo passo (vai para NEXT_ACTIONS.md)

Se for qualquer um desses, NÃO rode este comando — atualize o arquivo certo (ANCHOR LOOP).

Passos:
1. Confirme em 1 linha por que este turno não exige mudança de estado.
2. Rode: `node .strategy-anchor/hooks/nochange.js`
   - isso marca `runtime/current_turn.json` com `requires_update=false` e registra o turno em `audits/AUDIT_LOG.md`.
3. Diga ao usuário que o turno foi marcado como exploratório/sem mudança.
