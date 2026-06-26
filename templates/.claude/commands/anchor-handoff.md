---
description: Ritual de fim de sessão — escreve HANDOFF e sincroniza STATE para retomada limpa.
---

Faça o ritual de handoff para que a PRÓXIMA sessão retome sem depender desta conversa.

1. Atualize `state/STATE.md` com a verdade do agora: fase, Done, In Flight, Blocked, Last Decision, Next Step, Open Questions, Constraints, Do Not Forget. Não deixe nenhuma seção `##` faltando.
2. Reescreva `handoffs/HANDOFF.md` usando `.strategy-anchor/templates/HANDOFF_TEMPLATE.md`: onde estamos, decisões vigentes, decisões substituídas, hipóteses abertas, hipóteses rejeitadas, evidências por decisão, próximo passo, o que não pode ser esquecido, riscos.
3. Garanta que tudo que foi decidido nesta sessão virou ADR e que hipóteses novas estão em HYPOTHESES.md com Status. Registre a transição em `state/CONTEXT_LEDGER.md`.
4. Rode `node .strategy-anchor/tests/validate.js`. Só considere o handoff pronto com exit 0.
5. Diga ao usuário, em até 6 linhas, o que ficou registrado e qual é o próximo passo.
