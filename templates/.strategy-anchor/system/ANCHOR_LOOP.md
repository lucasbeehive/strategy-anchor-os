# ANCHOR LOOP — o loop obrigatório por prompt estratégico

> A cada prompt estratégico do usuário, o agente roda este loop ANTES de responder. Inputs triviais (reformatar, resumir) estão isentos.
>
> **AUTO CAPTURE MODE:** quem roda este loop é VOCÊ (Claude), automaticamente, a partir da conversa natural. O usuário NÃO precisa lembrar de slash command nenhum — detecte o tipo do input e registre sozinho. Os slash commands (`/anchor-decide`, `/anchor-hypo`...) são só overrides manuais para forçar/ajustar um registro.

## 1. LOAD — ler obrigatoriamente

Ler (ou confirmar que já leu nesta sessão) os arquivos canônicos:

- `CLAUDE.md`
- `.strategy-anchor/state/STATE.md`
- `.strategy-anchor/state/CURRENT_PHASE.md`
- `.strategy-anchor/state/CONTEXT_LEDGER.md`
- `.strategy-anchor/decisions/DECISION_LOG.md`
- `.strategy-anchor/hypotheses/RULES.md`
- `.strategy-anchor/hypotheses/HYPOTHESES.md`
- `.strategy-anchor/hypotheses/REJECTED.md`
- `.strategy-anchor/research/RESEARCH_INDEX.md`
- `.strategy-anchor/execution/NEXT_ACTIONS.md`
- `.strategy-anchor/handoffs/HANDOFF.md`

Se algum estiver faltando: PARAR, alertar, apontar anchor-doctor (fail-closed).

## 2. CLASSIFY — classificar o input

Classificar o prompt do usuário como uma ou mais categorias:

- CONTEXTO NOVO
- DECISÃO
- HIPÓTESE
- EVIDÊNCIA
- DÚVIDA
- MUDANÇA DE DIREÇÃO
- AÇÃO
- FEEDBACK
- CONTRADIÇÃO
- PERGUNTA EXPLORATÓRIA

Dizer ao usuário, em 1 linha, como classificou. A classificação determina quais arquivos serão tocados.

## 3. CHECK DRIFT — checar contradição

Verificar se o input contradiz:
- decisão vigente (DECISION_LOG / ADR aceito)
- hipótese rejeitada (REJECTED.md)
- regra confirmada (RULES.md)
- fase atual (CURRENT_PHASE.md)
- restrição do projeto (OPERATING_RULES / STATE)

Se contradizer: **não avançar automaticamente.** Obrigar o usuário a classificar como: nova hipótese / nova decisão / substituição de decisão / exceção temporária / correção de contexto. Registrar em `audits/DRIFT_LOG.md`.

## 4. UPDATE — atualizar arquivos canônicos ANTES de responder

Mapa categoria -> arquivo:

| Categoria | Atualiza |
|---|---|
| CONTEXTO NOVO | STATE.md, CONTEXT_LEDGER.md |
| DECISÃO | novo ADR + DECISION_LOG.md (e STATE "última decisão") |
| HIPÓTESE | HYPOTHESES.md (com status + evidência) |
| EVIDÊNCIA | RESEARCH_INDEX.md (+ raw opcional); atualizar a hipótese ligada |
| DÚVIDA | STATE.md (open questions) ou NEXT_ACTIONS.md |
| MUDANÇA DE DIREÇÃO | DRIFT_LOG.md + (novo ADR se muda decisão) + CURRENT_PHASE se muda fase |
| AÇÃO | NEXT_ACTIONS.md / EXECUTION_PLAN.md |
| FEEDBACK | RULES.md ou HYPOTHESES.md (aprende) |
| CONTRADIÇÃO | DRIFT_LOG.md (resolução obrigatória) |
| PERGUNTA EXPLORATÓRIA | nada obrigatório; pode virar IDEAS.md ou HYPOTHESES.md |

Regras duras aplicáveis: ver `OPERATING_RULES.md` (decisão sem registro não existe; hipótese não vira decisão sem ADR; rejeitada não some; ADR aceito imutável; evidência com fonte).

## 5. RESPOND — responder

Só responder depois de atualizar os arquivos certos OU justificar explicitamente por que nenhum precisou mudar (ex: pergunta exploratória pura). Na resposta, dizer o que foi registrado e onde.

> **Turn Update Gate (trava determinística):** ao receber o prompt, o hook `UserPromptSubmit` grava `runtime/current_turn.json` com uma classificação heurística (`requires_update`). Se o prompt parecer estratégico e, ao fim do turno, NENHUM arquivo canônico tiver sido tocado, o hook `Stop` falha fechado (exit 2). Conserte registrando nos arquivos. Se o turno realmente não exige mudança (pergunta exploratória / comando técnico), rode `/anchor-nochange` para liberar o gate — nunca para decisão, hipótese, evidência ou mudança de direção.

## 6. CHECKPOINT — registrar a passagem

Quando relevante, registrar a mudança em `CONTEXT_LEDGER.md` (mudança de contexto/estado) ou `audits/AUDIT_LOG.md` (checagem/auditoria). Se houve mudança estratégica, atualizar `HANDOFF.md`.

---

## Forma curta (cola mental)

LOAD -> CLASSIFY -> CHECK DRIFT -> UPDATE -> RESPOND -> CHECKPOINT.

"Eu li o estado? Classifiquei? Isso contradiz algo? Atualizei o arquivo certo? Só então respondo. Registrei a passagem?"
