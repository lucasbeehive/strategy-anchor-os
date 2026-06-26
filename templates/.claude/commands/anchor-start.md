---
description: Inicia um projeto novo no Strategy Anchor OS (carrega o Start Prompt e guia o começo). Atalho opcional — o caminho principal é colar o Start Prompt do README.
---

Você vai conduzir o **início de um projeto estratégico** no Strategy Anchor OS, em Auto Capture Mode. Este comando é um atalho opcional; o mesmo fluxo funciona colando o Start Prompt do `README.md`.

Faça nesta ordem:

1. **LOAD.** Rode o ANCHOR LOOP e leia os arquivos canônicos (`state/STATE.md`, `state/CURRENT_PHASE.md`, `decisions/DECISION_LOG.md`, `hypotheses/HYPOTHESES.md`, etc.). Rode `node .strategy-anchor/tests/validate.js`. Se exit 2 por arquivo quebrado, pare e aponte o anchor-doctor.

2. **Detecte se o projeto está vazio** (arquivos em estado inicial/placeholder, sem decisão/hipótese/contexto real). Projeto vazio é ponto de partida, não fail-closed.

3. **Classifique o modo inicial** a partir do que o usuário trouxer:
   - Brainstorm (fase 3) — ideia aberta/confusa/exploratória.
   - Contexto (fase 1) — informação solta para organizar.
   - Discovery (fase 2) — entender problema, público, mercado, oportunidade.
   - Research (fase 4) — pesquisar antes de decidir.
   - Estratégia (fase 6) — já há tese, criar opções estratégicas.
   - Decisão (fase 7) — perto de bater o martelo.
   - Execução (fase 8) — já existe decisão, virar plano.
   - Auditoria (fase 9) — revisar uma estratégia pronta (riscos/contradições).
   - Pasta vazia → **Fase 0 (Intake)**.

4. **Pergunte no máximo 5 coisas** essenciais para calibrar o projeto (Tema, contexto inicial, objetivo final, restrições, prazo). Se o usuário já trouxe contexto suficiente, não pergunte por perguntar: organize, classifique e proponha a próxima fase.

5. **Registre automaticamente** (Auto Capture Mode): contexto inicial em `STATE.md`; fase em `CURRENT_PHASE.md`; hipóteses em `HYPOTHESES.md`; dúvidas em `STATE.md` (Open Questions) ou `NEXT_ACTIONS.md`; próximos passos em `NEXT_ACTIONS.md`; qualquer decisão clara em `DECISION_LOG.md` + ADR; e o Turn Receipt do turno em `state/CONTEXT_LEDGER.md`.

6. **Não trate hipótese como decisão.** O que ainda não foi batido o martelo entra como hipótese a validar. Só vira decisão com ADR.

Ao final, diga em 1 linha qual modo inicial você escolheu, qual fase ficou registrada e qual é o próximo passo.
