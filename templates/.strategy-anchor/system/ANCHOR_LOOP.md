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

**Projeto novo (primeiro turno):** se os arquivos existem mas estão em estado inicial/placeholder (nenhuma decisão, hipótese ou contexto real registrado), o projeto está **vazio**. Não é fail-closed — é o ponto de partida. Trate o turno como **início de projeto** (geralmente disparado pelo Start Prompt do `README.md`): classifique o **modo inicial** (Brainstorm / Contexto / Discovery / Research / Estratégia / Decisão / Execução / Auditoria; vazio → Fase 0 Intake), faça no máximo 5 perguntas de calibração e registre o contexto inicial antes de seguir. Não invente estado que o usuário não deu.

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

> **Turn Update Gate (trava determinística):** ao receber o prompt, o hook `UserPromptSubmit` grava `runtime/current_turn.json` com `turn_id` único e uma classificação heurística (`requires_update`). Se o prompt parecer estratégico e, ao fim do turno, NÃO houver **Turn Receipt** desse `turn_id`, o hook `Stop` falha fechado (exit 2). Conserte registrando o Turn Receipt (ver contrato abaixo). Se o turno realmente não exige mudança (pergunta exploratória / comando técnico), rode `/anchor-nochange` para liberar o gate — nunca para decisão, hipótese, evidência ou mudança de direção.

## 6. CHECKPOINT — registrar a passagem (Turn Receipt)

Quando o turno é estratégico (decisão / hipótese / evidência / mudança de direção), o
CHECKPOINT é **obrigatório** e tem forma fixa — o **Turn Receipt**. Ele é a prova, ligada ao
`turn_id`, de que o turno foi capturado. Sem ele, o `Stop` hook falha fechado.

### Contrato do Turn Receipt

Escreva em `state/CONTEXT_LEDGER.md` (preferido) **ou** `audits/AUDIT_LOG.md`. Duas formas
são aceitas pelo gate:

- **Heading:** `## Turn Receipt — <turn_id>`
- **Token inline:** uma linha contendo `TURN_ID=<turn_id>` (ex.: numa linha de tabela do AUDIT_LOG).

Campos do recibo (no `CONTEXT_LEDGER.md`):

```
## Turn Receipt — T-xxxxx-yyyy
- Timestamp: 2026-06-25T14:00:00Z
- Classification: decision | hypothesis | evidence | direction-change | nochange
- Prompt summary: <resumo curto do que o usuário pediu>
- Files updated: DECISION_LOG.md, adr/ADR-7.md, STATE.md
- State delta: <o que mudou no estado, 1 linha>
- Linked: D-7 / H-3 / R-4 (decisão, hipótese ou evidência ligada)
- No-change reason: <só para nochange; por que nada mudou>
```

`turn_id` vem de `runtime/current_turn.json` (gerado pelo `UserPromptSubmit`). O contexto
injetado no início do turno já te diz o id: "registre `TURN_ID=<id>`...".

### Turnos exploratórios (sem mudança)

Pergunta exploratória pura / comando técnico **não** muda estado, mas ainda fecha o turno.
Use `/anchor-nochange` — ele grava um Turn Receipt com `Classification: nochange` e o motivo.
**Proibido** usar `nochange` para mascarar decisão, hipótese, evidência ou mudança de direção.

### Por que isso é fail-closed de verdade

- **mtime não basta.** Tocar um arquivo (mudar timestamp) não satisfaz o gate — só o Turn
  Receipt do `turn_id` conta. mtime fica como sinal **auxiliar** apenas.
- **`stop_hook_active` não é bypass.** Se o turno fecha sem receipt, o `Stop` tenta a
  auto-correção (exit 2) até `MAX_RECOVERY`; esgotado, grava `BREACH turno <id>` em
  `AUDIT_LOG.md` e para de forma **explícita** (`{"continue": false}`) — nunca exit 0 silencioso.
- **BREACH é veneno persistente.** O `anchor-doctor` (`validate.js`) falha fechado enquanto
  existir `BREACH turno <id>` sem o Turn Receipt correspondente. Janela nova não limpa a
  dívida: o único jeito de destravar é **escrever o receipt**.

---

## Forma curta (cola mental)

LOAD -> CLASSIFY -> CHECK DRIFT -> UPDATE -> RESPOND -> CHECKPOINT.

"Eu li o estado? Classifiquei? Isso contradiz algo? Atualizei o arquivo certo? Só então respondo. Registrei a passagem?"
