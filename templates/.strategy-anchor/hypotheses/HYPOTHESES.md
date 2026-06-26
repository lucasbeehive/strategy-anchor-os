# HYPOTHESES — hipóteses em teste

> Tudo que ainda é APOSTA, não verdade. Toda hipótese tem Status (o anchor-doctor exige). Hipótese NÃO é decisão: ela só vira decisão via ADR. Hipótese derrubada NÃO some: muda Status para `rejeitada` e (opcional) ganha linha em REJECTED.md.

## Status válidos
- `aberta` — registrada, ainda não testada.
- `em teste` — sendo investigada (research/experimento em curso).
- `confirmada` — evidência sustenta. Pode virar RULES.md ou alimentar uma decisão.
- `rejeitada` — evidência derruba. Vai para REJECTED.md com motivo.

## Formato
Cada hipótese: id `H-<n>`, enunciado, Status, evidência/origem, data, link para research se houver.

## Hipóteses

### H-000 (semente — pode apagar)
- **Enunciado:** (exemplo) O público-alvo prioriza X sobre Y.
- **Status:** aberta
- **Evidência / origem:** nenhuma ainda (hipótese de partida).
- **Data:** (install)
- **Research:** -

> Toda hipótese listada aqui DEVE ter a linha `- **Status:**`. Sem Status = anchor-doctor falha.
