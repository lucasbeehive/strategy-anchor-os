# CLAUDE.md — Strategy Anchor OS está instalado neste workspace

Este é um workspace de ESTRATÉGIA ancorado. A fonte da verdade NÃO é esta conversa — são os arquivos em `.strategy-anchor/`. Se algo não está nos arquivos, não aconteceu.

## O que fazer no início de TODA sessão
1. Leia `.strategy-anchor/state/STATE.md` e `.strategy-anchor/state/CURRENT_PHASE.md`.
2. Rode `node .strategy-anchor/tests/validate.js`. Se exit 2 (FAIL-CLOSED), conserte os arquivos canônicos ANTES de qualquer trabalho novo.
3. Use `/anchor-resume` para reconstruir o entendimento completo.

## ANCHOR LOOP — em todo prompt estratégico
LOAD → CLASSIFY → CHECK DRIFT → UPDATE → RESPOND → CHECKPOINT.
Antes de responder, classifique a entrada (contexto novo, decisão, hipótese, evidência, dúvida, mudança de direção, ação, feedback, contradição, pergunta) e REGISTRE no arquivo certo. Detalhe em `.strategy-anchor/system/ANCHOR_LOOP.md`.

## Regras duras (não negociáveis)
- Decisão sem registro não existe. Decisão `accepted` exige um ADR em `.strategy-anchor/decisions/adr/`.
- Hipótese NÃO é decisão. Hipótese vira decisão só via ADR.
- ADR aceito é imutável; para mudar de ideia, crie um novo que marca o antigo como `superseded`.
- Hipótese/caminho rejeitado não some: vai para `hypotheses/REJECTED.md` com motivo.
- Toda hipótese tem Status. Todo NEXT_ACTIONS tem ao menos uma ação concreta.
- Se você não consegue provar o estado pelos arquivos, FALHE FECHADO (pare e avise), não invente.
Lista completa: `.strategy-anchor/system/OPERATING_RULES.md`.

## Mapa dos arquivos
- `system/` — método, fases, regras, loop, validação (leitura).
- `state/` — STATE.md (snapshot), CURRENT_PHASE.md, CONTEXT_LEDGER.md (append-only).
- `decisions/` — DECISION_LOG.md + adr/ (ADRs append-only).
- `hypotheses/` — HYPOTHESES.md, RULES.md, REJECTED.md.
- `research/` — RESEARCH_INDEX.md + raw/.
- `brainstorm/`, `execution/`, `handoffs/`, `audits/`, `templates/`, `tests/`, `hooks/`.

## Comandos
`/anchor-status`, `/anchor-load`, `/anchor-decide`, `/anchor-hypo`, `/anchor-research`, `/anchor-phase`, `/anchor-handoff`, `/anchor-resume`, `/anchor-nochange`.

## Turn Update Gate
A cada prompt, o hook `UserPromptSubmit` classifica se o turno é estratégico e grava `runtime/current_turn.json`. Se for estratégico e o turno fechar SEM tocar nenhum arquivo canônico, o hook `Stop` falha fechado (exit 2). Registre nos arquivos certos. Se o turno realmente não exige mudança (pergunta exploratória/comando técnico), rode `/anchor-nochange` — nunca para decisão, hipótese, evidência ou mudança de direção.

## Fim de sessão
Sempre rode `/anchor-handoff` antes de encerrar. O que não for persistido se perde na próxima janela.
