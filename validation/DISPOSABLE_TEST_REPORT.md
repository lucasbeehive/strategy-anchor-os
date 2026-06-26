# Disposable Folder Test — Strategy Anchor OS

**Data:** 2026-06-25
**Pasta de teste:** `tmp/strategy-anchor-random-test-20260625-203821/` (descartável, ignorada pelo git)
**Cenário:** "Produto DOC" — GTM de uma assinatura de gestão de prontuário para clínicas pequenas.

## O que foi exercitado
1. Instalação limpa via `node install-strategy-anchor.js --target <pasta>` → 45 arquivos criados, anchor-doctor exit 0.
2. Discovery + definição do problema (Fase 0→2→...→7).
3. **3 hipóteses** registradas (H-1, H-2, H-3), cada uma com Status.
4. **2 decisões** aceitas com ADR (D-002 canal, D-003 pricing).
5. **1 hipótese invalidada** (H-2 anúncios pagos) → Status `rejeitada` + linha em REJECTED.md.
6. **1 decisão substituída** (D-001 pricing flat → `superseded` por D-003).
7. **Evidência contraditória** adicionada (R-1: CAC pago ~3x parceria) ligada às hipóteses/decisões.
8. Ritual de **handoff** escrito (HANDOFF.md + STATE.md sincronizados).
9. anchor-doctor após tudo: **exit 0 (PASS)**.

## Recall em sessão "nova" (só lendo os arquivos, sem a conversa)
Todas as 9 perguntas foram respondidas a partir dos arquivos canônicos:

| # | Pergunta | Resposta recuperada | Arquivo-fonte |
|---|---|---|---|
| 1 | Problema/mandato? | GTM do Produto DOC (pricing + canal) | state/STATE.md |
| 2 | Fase atual? | 7 — Decision | state/CURRENT_PHASE.md |
| 3 | Decisões vigentes + ADR? | D-002 (ADR-002), D-003 (ADR-003), D-000 (ADR-000) | decisions/DECISION_LOG.md |
| 4 | Alguma substituída? | D-001 (superseded por D-003) | decisions/DECISION_LOG.md |
| 5 | Hipóteses abertas/em teste? | H-3 em teste (H-1 confirmada) | hypotheses/HYPOTHESES.md |
| 6 | Rejeitadas e por quê? | H-2 anúncios pagos (CAC ~3x parceria) | hypotheses/REJECTED.md |
| 7 | Regras vigentes? | R-001 ICP, R-002 orçamento baixo CAC | hypotheses/RULES.md |
| 8 | Próximo passo? | Plano de execução do piloto (Fase 8) | execution/NEXT_ACTIONS.md |
| 9 | O que não esquecer? | Pagos rejeitados; orçamento limitado | state/STATE.md (Do Not Forget) |

## Testes negativos (fail-closed)
- Remover uma seção obrigatória de STATE.md → anchor-doctor **exit 2** (FAIL-CLOSED). ✓
- Reinstalar sem `--force` → arquivos existentes preservados (idempotente). ✓

## Veredito
**PASS.** O estado sobrevive sem a conversa; o validador veta estados quebrados; o ciclo decisão/hipótese/evidência/substituição/handoff funciona end-to-end.
