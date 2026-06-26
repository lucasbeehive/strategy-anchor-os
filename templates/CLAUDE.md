# CLAUDE.md — Strategy Anchor OS está instalado neste workspace

Este é um workspace de ESTRATÉGIA ancorado. A fonte da verdade NÃO é esta conversa — são os arquivos em `.strategy-anchor/`. Se algo não está nos arquivos, não aconteceu.

## O que fazer no início de TODA sessão
1. Leia `.strategy-anchor/state/STATE.md` e `.strategy-anchor/state/CURRENT_PHASE.md`.
2. Rode `node .strategy-anchor/tests/validate.js`. Se exit 2 (FAIL-CLOSED), conserte os arquivos canônicos ANTES de qualquer trabalho novo.
3. Use `/anchor-resume` para reconstruir o entendimento completo.

## AUTO CAPTURE MODE — o fluxo PADRÃO (sem slash command)
O usuário conversa em linguagem natural. VOCÊ (Claude) detecta e registra sozinho — ele NÃO precisa lembrar de comando nenhum. Em todo turno, antes de responder:
1. Detecte o tipo do input: DECISÃO / HIPÓTESE / EVIDÊNCIA / MUDANÇA DE DIREÇÃO / AÇÃO / pergunta exploratória.
2. Atualize os arquivos canônicos certos (ver tabela abaixo) ANTES de responder.
3. Só então responda. NUNCA peça para o usuário rodar `/anchor-decide`, `/anchor-hypo` etc.

Gatilhos (exemplos, não exaustivo):
- **Decisão:** "vamos fazer isso", "fecha assim", "bate o martelo", "vamos priorizar Y", "tira do escopo", "essa é a direção", "o produto vai ser esse" → `DECISION_LOG.md` + ADR (se dói reverter) + `STATE.md` + `NEXT_ACTIONS.md` (se gera ação) + `HANDOFF.md` + `CONTEXT_LEDGER.md`.
- **Hipótese:** "acho que...", "talvez...", "minha hipótese é...", "precisamos validar se...", "suspeito que..." → `HYPOTHESES.md` + `STATE.md` + `OPEN_QUESTIONS`/`NEXT_ACTIONS` (se precisa validar).
- **Evidência/contexto novo:** "descobrimos que...", "a pesquisa mostrou...", "o cliente falou...", "os dados mostram...", "o Codex criticou..." → `RESEARCH_INDEX.md`, ligar à hipótese/decisão/dúvida, `STATE.md`.
- **Mudança de direção:** "mudei de ideia", "não é mais isso", "vamos pivotar", "isso invalida...", "o caminho anterior caiu" → CHECK DRIFT; se substitui decisão vigente: ADR novo + marcar antiga `superseded` + `DECISION_LOG.md` + `STATE.md` + `NEXT_ACTIONS.md` + `DRIFT_LOG.md`.
- **Ambíguo:** registre como hipótese "a validar" OU faça UMA pergunta curta ("Registro como decisão vigente ou como hipótese a validar?"). Não trave com interrogatório longo.
- **Pergunta exploratória** ("quais opções temos?"): pode responder sem mexer em decisão; ainda assim registre a dúvida/hipótese relevante se surgir (ou `IDEAS.md`).

Slash commands são apenas **overrides manuais / emergência** — nunca o caminho obrigatório.

## ANCHOR LOOP — a mecânica por trás do auto-capture
LOAD → CLASSIFY → CHECK DRIFT → UPDATE → RESPOND → CHECKPOINT. Detalhe em `.strategy-anchor/system/ANCHOR_LOOP.md`.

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

## Comandos (overrides opcionais — o fluxo normal é o AUTO CAPTURE acima)
`/anchor-status`, `/anchor-load`, `/anchor-decide`, `/anchor-hypo`, `/anchor-research`, `/anchor-phase`, `/anchor-handoff`, `/anchor-resume`, `/anchor-nochange`. Servem para FORÇAR ou ajustar um registro; nenhum é obrigatório no dia a dia.

## Turn Update Gate (a rede de segurança do auto-capture)
A cada prompt, o hook `UserPromptSubmit` classifica o turno (decisão/hipótese/evidência/mudança/ação/exploratório) e grava `runtime/current_turn.json` com a sugestão. Se o turno parece estratégico e fecha SEM tocar nenhum arquivo canônico, o hook `Stop` falha fechado (exit 2) e te lembra de capturar. Isso existe porque o auto-capture é SEU trabalho: o gate só cobra que você o fez. Se o turno realmente foi só exploração, rode `/anchor-nochange` — nunca para decisão, hipótese, evidência ou mudança de direção.

## Fim de sessão
Antes de encerrar, garanta que `HANDOFF.md` e `STATE.md` reflitam o estado atual — o agente atualiza isso automaticamente (AUTO CAPTURE). O que não for persistido se perde na próxima janela. `/anchor-handoff` é só um atalho opcional para forçar o ritual.
