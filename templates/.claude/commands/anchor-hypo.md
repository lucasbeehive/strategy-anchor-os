---
description: Registra ou atualiza uma hipótese (com Status) em HYPOTHESES.md.
argument-hint: <enunciado da hipótese OU "H-n: novo status">
---

Entrada: "$ARGUMENTS"

Regras: hipótese é APOSTA, não decisão. Toda hipótese tem Status. Hipótese derrubada não some.

1. Se for nova: pegue o próximo id `H-<n>` em `.strategy-anchor/hypotheses/HYPOTHESES.md` e adicione um bloco usando `.strategy-anchor/templates/HYPOTHESIS_TEMPLATE.md` (enunciado falsificável, Status `aberta`, origem, como testar, data).
2. Se for atualização de uma existente (`H-n: <status>`): mude o `- **Status:**` para `aberta` | `em teste` | `confirmada` | `rejeitada` e anote a evidência que motivou.
3. Se virou `rejeitada`: adicione a linha correspondente em `hypotheses/REJECTED.md` (item, tipo, motivo, evidência, data). Não apague o bloco original; só marque o Status.
4. Se virou `confirmada` e vira verdade operacional (algo que o agente NÃO deve mais re-questionar a cada ciclo): registre-a em `RULES.md` com origem e data. Isso é obrigatório, não opcional.
5. NUNCA promova hipótese a decisão aqui. Para isso use `/anchor-decide` (exige ADR).
6. Rode `node .strategy-anchor/tests/validate.js` e confirme que toda hipótese tem Status.
