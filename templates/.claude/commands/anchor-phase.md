---
description: Move o workspace para outra fase (0-10), com critério de avanço checado.
argument-hint: <numero da fase 0-10 ou "next">
---

Mudar de fase: "$ARGUMENTS"

As fases e seus critérios estão em `.strategy-anchor/system/PHASES.md`. NÃO pule fase sem cumprir o critério de saída da fase atual.

1. Leia `state/CURRENT_PHASE.md` (fase atual) e o critério de avanço da fase atual em `system/PHASES.md`.
2. Verifique, OLHANDO OS ARQUIVOS, se o critério de saída foi cumprido. Se não, diga exatamente o que falta e PARE (não avance).
3. Se "next": destino = fase atual + 1 (máx 10). Se número: use o número (0-10).
4. Atualize `state/CURRENT_PHASE.md` (`PHASE:` e `NAME:`) e a seção `## Current Phase` de `state/STATE.md`.
5. Registre a transição em `state/CONTEXT_LEDGER.md` (Data | Tipo=MUDANÇA DE FASE | Resumo | Arquivos) e atualize `## Next Step` em STATE.md com a primeira ação da nova fase.
6. Rode `node .strategy-anchor/tests/validate.js` e confirme exit 0.
