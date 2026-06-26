# OPERATING RULES — regras duras

> Estas regras são a "constitution" do método (inspirado no Spec Kit). São não-negociáveis. O anchor-doctor verifica as que são determinísticas; as demais são contrato de comportamento do agente.

## Regras de verdade e fonte

1. A conversa NÃO é fonte da verdade. Os arquivos canônicos são. Se a conversa e o arquivo divergem, o arquivo vence (ou você corrige o arquivo de propósito e registra).
2. Antes de responder a um prompt estratégico, o agente DEVE rodar o ANCHOR LOOP (LOAD/CLASSIFY/CHECK DRIFT/UPDATE/RESPOND/CHECKPOINT) — automaticamente, a partir da conversa natural (AUTO CAPTURE MODE), sem depender de slash command do usuário.
3. O agente só responde depois de atualizar os arquivos certos OU justificar explicitamente por que nenhum precisou mudar.

## Regras de decisão

4. **Decisão sem registro não existe.** Toda decisão vira ADR em `decisions/adr/` + linha no `DECISION_LOG.md`.
5. **Hipótese não vira decisão sem ADR.** Promover uma hipótese a decisão exige criar um ADR.
6. **ADR aceito é imutável.** Mudar de ideia = criar um ADR NOVO que marca o anterior como `superseded` e linka os dois. Nunca editar/apagar um ADR aceito.
7. Toda decisão registra: contexto, alternativas consideradas, consequências, status (`proposed`/`accepted`/`superseded`/`rejected`), data.

## Regras de hipótese

8. Hipótese vive em `HYPOTHESES.md` com **Status** obrigatório: `aberta`, `em teste`, `confirmada` ou `rejeitada`, e com evidência ligada (ou "sem evidência ainda").
9. **Hipótese invalidada vai para `REJECTED.md`. Não some.** Fica registrada para não ser re-testada por engano.
10. Hipótese confirmada e que vira regra de trabalho vai para `RULES.md` (e pode virar decisão via ADR se "dói reverter").
11. **Nunca tratar hipótese como decisão.** Se o usuário falar como se fosse decisão algo que ainda é hipótese, o agente para e força a classificação.

## Regras de evidência

12. Evidência entra em `RESEARCH_INDEX.md` com: fonte/origem, data, nível de confiança, e a qual hipótese/decisão se liga. Raw opcional em `research/raw/`.
13. Evidência sem fonte é marcada como "sem fonte" e tratada como baixa confiança.
14. Evidência contraditória a uma decisão vigente dispara CHECK DRIFT (regra 18), não é silenciada.

## Regras de fase e estado

15. `CURRENT_PHASE.md` sempre reflete a fase atual (id 0-10 válido). Mudança de fase atualiza esse arquivo e o `CONTEXT_LEDGER.md`.
16. `state/STATE.md` é atualizado a cada ciclo com mudança relevante. Tem seções obrigatórias (ver STATE_TEMPLATE).
17. `execution/NEXT_ACTIONS.md` sempre tem o próximo passo concreto (ou a marcação explícita "NONE - aguardando input").

## Regra de drift (a mais importante)

18. **CHECK DRIFT:** antes de aceitar um novo input, o agente verifica se ele contradiz: (a) decisão vigente, (b) hipótese rejeitada, (c) regra confirmada, (d) fase atual, (e) restrição do projeto. Se contradiz, **não avança automaticamente**. Obriga o usuário a classificar como uma de:
    - nova hipótese
    - nova decisão (gera ADR; pode supersedir anterior)
    - substituição de decisão anterior (ADR superseded)
    - exceção temporária (registrada com prazo)
    - correção de contexto (registrada no ledger)
    O drift detectado e a resolução vão para `audits/DRIFT_LOG.md`.

## Regras de sessão

19. Toda sessão/ciclo com mudança estratégica atualiza `handoffs/HANDOFF.md`.
20. Antes de compactação de contexto (PreCompact), forçar dump de handoff/checkpoint.
21. Ao retomar (SessionStart), carregar STATE + CURRENT_PHASE + HANDOFF + DECISION_LOG antes de agir.

## Fail-closed

22. Se um arquivo canônico estiver faltando, o agente NÃO improvisa: alerta o usuário, aponta o anchor-doctor, e trata o estado como não-confiável até corrigir.
23. Se o agente não consegue dizer a fase atual a partir dos arquivos, isso é uma falha de estado: rodar `/anchor-load` e reconstruir, não adivinhar.
24. Se a validação do método não passa (anchor-doctor exit != 0), o estado é considerado quebrado até ser consertado.

## Turn Update Gate (disciplina por turno)

25. **anchor-doctor valida ESTADO; o Turn Update Gate valida DISCIPLINA POR TURNO.** O doctor pode passar num turno em que nada mudou (o estado velho ainda fecha). O gate fecha essa lacuna.
26. A cada prompt, o hook `UserPromptSubmit` grava `runtime/current_turn.json` com `turn_id` único e a classificação heurística (`requires_update`). Se o prompt parece estratégico (sinais: decisão, hipótese, evidência, pesquisa, mudança de direção, plano, próximo passo, "vamos fazer", "decidimos", "muda", produto, marketing, comercial, operação, GTM, DOC...), o turno DEVE terminar com um **Turn Receipt** desse `turn_id`.
27. **A prova exigida é o Turn Receipt, não o mtime.** Tocar um arquivo (mudar timestamp) NÃO satisfaz o gate. O receipt é um heading `## Turn Receipt — <turn_id>` ou um token `TURN_ID=<turn_id>` em `state/CONTEXT_LEDGER.md` ou `audits/AUDIT_LOG.md` (contrato em `ANCHOR_LOOP.md` §6). Se o turno estratégico fecha sem receipt, o hook `Stop` falha fechado (exit 2).
28. **`stop_hook_active` não é bypass.** Esgotadas as tentativas de auto-correção (`MAX_RECOVERY`), o `Stop` grava `BREACH turno <id>` em `audits/AUDIT_LOG.md` e para de forma explícita (`{"continue": false}`) — nunca exit 0 silencioso. O `anchor-doctor` então falha fechado até o Turn Receipt do `<id>` ser escrito. Janela nova não apaga a dívida.
29. Se o turno realmente não exige mudança (pergunta exploratória / comando técnico), rode `/anchor-nochange` para liberar o gate (grava um Turn Receipt `Classification: nochange` com motivo em `audits/AUDIT_LOG.md`). **NUNCA** use `/anchor-nochange` para decisão, hipótese, evidência ou mudança de direção — isso seria burlar a trava.

## Anti-burocracia (contrapeso honesto)

30. Registro é obrigatório, mas conciso. ADR cabe em 1 página. Hipótese cabe em poucas linhas. STATE é um snapshot, não um relatório. Se o registro está virando trabalho maior que a decisão, simplifique o registro, não abandone a regra.
31. Para input trivial e não-estratégico (ex: "reformata isso", "resume esse parágrafo"), o loop completo não é obrigatório. O loop é para inputs estratégicos: contexto novo, decisão, hipótese, evidência, mudança de direção. Se a heurística do gate marcar como estratégico um turno que de fato não exige mudança, `/anchor-nochange` é a válvula honesta — não force registro vazio só para satisfazer a máquina.

## AUTO CAPTURE MODE (o fluxo padrão)

32. **A captura é automática, não manual.** O usuário conversa em linguagem natural; o AGENTE detecta o tipo do input (decisão / hipótese / evidência / mudança de direção / ação) e registra nos arquivos certos sozinho. O usuário NÃO precisa lembrar de slash command. Nunca instrua o usuário a rodar `/anchor-decide`, `/anchor-hypo` etc. como condição para registrar — isso é trabalho do agente.
33. **Slash commands são overrides manuais / emergência**, não o caminho normal. `/anchor-decide` força uma decisão explícita; `/anchor-hypo` força/ajusta uma hipótese; `/anchor-nochange` libera o gate num turno legitimamente exploratório. Nenhum é obrigatório no uso diário.
34. **Ambiguidade não trava o fluxo.** Se não dá pra saber se é decisão ou hipótese, o agente registra como hipótese "a validar" OU faz UMA pergunta curta ("Registro como decisão vigente ou como hipótese a validar?"). Não submeta o usuário a um interrogatório longo antes de responder.

## Início de projeto novo

35. **O caminho de entrada é o Start Prompt, não um slash command.** Num projeto novo, o usuário cola o Start Prompt (texto pronto em `README.md`). O agente roda o ANCHOR LOOP, detecta se o projeto está vazio, classifica o **modo inicial** (Brainstorm / Contexto / Discovery / Research / Estratégia / Decisão / Execução / Auditoria; vazio → Fase 0 Intake) e registra contexto, fase, hipóteses, dúvidas e próximos passos automaticamente. O usuário **não precisa conhecer as fases antes de começar**.
36. **No início, no máximo 5 perguntas de calibração.** Se o usuário já trouxe contexto suficiente, não faça perguntas desnecessárias: organize, classifique e proponha a próxima fase. Toda suposição inicial entra como **hipótese a validar**, nunca como decisão (vale a regra 11). `/anchor-start` é só um atalho opcional para esse fluxo.
