# CLAUDE.md — Strategy Anchor OS está instalado neste workspace

Este é um workspace de ESTRATÉGIA ancorado. A fonte da verdade NÃO é esta conversa — são os arquivos em `.strategy-anchor/`. Se algo não está nos arquivos, não aconteceu.

## Projeto novo? (primeira vez nesta pasta)
Se ainda não há estado registrado, o usuário vai colar o **Start Prompt** (ver `README.md`, seção "Como começar um novo projeto"). Quando isso acontecer, você deve:
1. Rodar o ANCHOR LOOP e ler os arquivos canônicos; detectar se o projeto está **vazio**.
2. Classificar o **modo inicial** a partir da fala dele: Brainstorm (fase 3) / Contexto (1) / Discovery (2) / Research (4) / Estratégia (6) / Decisão (7) / Execução (8) / Auditoria (9). Pasta vazia → **Fase 0 (Intake)**.
3. Fazer **no máximo 5 perguntas** essenciais para calibrar (menos, se ele já trouxe contexto suficiente).
4. Registrar automaticamente: contexto inicial em `STATE.md`; fase em `CURRENT_PHASE.md`; hipóteses em `HYPOTHESES.md`; dúvidas em `STATE.md` (Open Questions) / `NEXT_ACTIONS.md`; próximos passos em `NEXT_ACTIONS.md`; decisão clara em `DECISION_LOG.md` + ADR; e o Turn Receipt do turno em `CONTEXT_LEDGER.md`.
5. **Não tratar hipótese como decisão** — o que não foi batido o martelo entra como hipótese a validar.
O comando `/anchor-start` é um atalho opcional que carrega esse mesmo fluxo; o caminho principal é o Start Prompt colado.

## O que fazer no início de TODA sessão (projeto já iniciado)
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
`/anchor-start` (atalho para iniciar projeto novo), `/anchor-status`, `/anchor-load`, `/anchor-decide`, `/anchor-hypo`, `/anchor-research`, `/anchor-phase`, `/anchor-handoff`, `/anchor-resume`, `/anchor-nochange`. Servem para FORÇAR ou ajustar um registro; nenhum é obrigatório no dia a dia.

## Turn Receipt Gate (a rede de segurança do auto-capture)
A cada prompt, o hook `UserPromptSubmit` classifica o turno (decisão/hipótese/evidência/mudança/ação/exploratório) e grava `runtime/current_turn.json` com um `turn_id` único + a sugestão. O contexto injetado te diz o id ("registre `TURN_ID=<id>`..."). Se o turno parece estratégico, ele tem de terminar com um **Turn Receipt** desse `turn_id` — um heading `## Turn Receipt — <id>` ou um token `TURN_ID=<id>` em `state/CONTEXT_LEDGER.md` ou `audits/AUDIT_LOG.md`. Senão, o hook `Stop` falha fechado (exit 2) e te força a capturar.

**Tocar arquivo (mtime) NÃO basta** — só o Turn Receipt prova o registro. **`stop_hook_active` não é bypass:** se você insistir em fechar sem receipt, depois de algumas tentativas o Stop grava `BREACH turno <id>` em `AUDIT_LOG.md` e para de forma explícita; o `anchor-doctor` então falha fechado até alguém escrever o receipt do `<id>`. Janela nova não apaga a dívida. Se o turno realmente foi só exploração, rode `/anchor-nochange` (grava um Turn Receipt `nochange`) — nunca para decisão, hipótese, evidência ou mudança de direção.

## Fim de sessão
Antes de encerrar, garanta que `HANDOFF.md` e `STATE.md` reflitam o estado atual — o agente atualiza isso automaticamente (AUTO CAPTURE). O que não for persistido se perde na próxima janela. `/anchor-handoff` é só um atalho opcional para forçar o ritual.
