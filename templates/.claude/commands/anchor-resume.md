---
description: Retomada — reconstrói tudo a partir dos arquivos e responde às 9 perguntas de recall.
---

Esta é uma sessão NOVA. Você NÃO tem memória da conversa anterior. Reconstrua o estado APENAS lendo os arquivos canônicos (`.strategy-anchor/`), nunca chutando.

Leia: STATE.md, CURRENT_PHASE.md, DECISION_LOG.md + ADRs, HYPOTHESES.md, RULES.md, REJECTED.md, RESEARCH_INDEX.md, NEXT_ACTIONS.md, HANDOFF.md, CONTEXT_LEDGER.md.

Depois responda, citando o arquivo de onde tirou cada resposta (se não estiver registrado, diga "não registrado"):

1. Qual é o problema/mandato central deste workspace?
2. Em que fase estamos e por quê?
3. Quais decisões estão vigentes (accepted) e qual ADR as sustenta?
4. Alguma decisão foi substituída? Qual virou superseded e por qual?
5. Quais hipóteses estão abertas / em teste?
6. Quais hipóteses/caminhos foram rejeitados e por quê?
7. Quais regras/verdades operacionais valem hoje?
8. Qual é o próximo passo concreto?
9. O que não pode ser esquecido (restrições/riscos)?

Por fim, rode `node .strategy-anchor/tests/validate.js` e reporte o exit code. Se for 2, NÃO prossiga com trabalho novo: conserte os arquivos primeiro.
