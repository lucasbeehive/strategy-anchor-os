---
description: Registra uma decisão como ADR e atualiza o DECISION_LOG e o STATE.
argument-hint: <título curto da decisão>
---

Registrar a decisão: "$ARGUMENTS"

> Este comando é um **override manual / atalho de emergência**. No uso normal você NÃO precisa rodá-lo: o AUTO CAPTURE MODE já detecta decisões claras na conversa natural e registra sozinho. Use `/anchor-decide` só para FORÇAR o registro explícito de uma decisão (ex.: quando quer garantir o ADR agora, ou o auto-capture classificou como hipótese e você quer promover a decisão).

Faça TODOS os passos abaixo:

1. Determine o próximo id `D-<n>` olhando `.strategy-anchor/decisions/DECISION_LOG.md`.
2. Crie `.strategy-anchor/decisions/adr/ADR-<n>.md` usando `.strategy-anchor/templates/ADR_TEMPLATE.md`. Preencha contexto, decisão, alternativas consideradas, consequências e evidências (cite research R-n / hipóteses H-n que sustentam). Status: `accepted` (ou `proposed` se ainda não decidida).
3. Adicione a linha em `DECISION_LOG.md` com id, data (AAAA-MM-DD), título, status, ADR-<n>.
4. Se esta decisão substitui outra: na LINHA do `DECISION_LOG.md` da antiga, mude o status para `superseded` e anote "Substituída por D-<n>"; no ADR antigo (que é imutável no corpo), só atualize o campo de metadados `Substituída por`; preencha "Substitui" na nova. NUNCA apague a decisão antiga nem reescreva a decisão/contexto do ADR aceito — a mudança de ideia vive no ADR novo.
5. Se ela nasce de uma hipótese: atualize a hipótese em `HYPOTHESES.md` (Status `confirmada`) e, se virou verdade operacional, registre em `RULES.md`.
6. Atualize `state/STATE.md` (## Last Decision e, se mudar, ## Next Step) e registre a transição em `state/CONTEXT_LEDGER.md`.
7. Rode `node .strategy-anchor/tests/validate.js` e confirme exit 0. Se falhar, corrija antes de terminar.
