# Strategy Anchor OS

Memória externa persistente e **fail-closed** para trabalho de **estratégia** (não-código) no Claude Code.

A conversa com a IA esquece. Decisões viram "a gente já falou disso", hipótese vira "fato", e ninguém sabe mais em que pé está o projeto. O Strategy Anchor OS resolve isso movendo a fonte da verdade da **conversa** para **arquivos canônicos** numa pasta `.strategy-anchor/`, e instalando um validador determinístico que **veta** estados quebrados.

> Princípio central: **a conversa não é a fonte da verdade — os arquivos são.** Se o sistema não consegue provar o estado pelos arquivos, ele falha fechado (para e avisa) em vez de improvisar.

## Para quem é

Quem usa o Claude Code para marketing, produto, GTM, comercial, growth, operação, decisão executiva — qualquer trabalho estratégico longo onde **perder contexto custa caro**. Não é um framework de desenvolvimento de software.

## O que você ganha

- **Estado que sobrevive à sessão.** Abra uma janela nova e o agente reconstrói tudo só lendo os arquivos.
- **Decisões com rastro (ADR).** Decisão aceita exige um ADR; ADR aceito é imutável; mudar de ideia cria um novo que marca o antigo como `superseded`.
- **Hipótese ≠ decisão.** Hipóteses têm Status (`aberta` / `em teste` / `confirmada` / `rejeitada`). O que foi rejeitado não some — vai pro cemitério com motivo.
- **Fail-closed de verdade.** Um validador (`anchor-doctor`) checa invariantes e sai com erro se o estado não fecha. Os hooks do Claude Code injetam esse estado a cada sessão/prompt e bloqueiam o fim do turno se algo quebrou.
- **Turn Receipt Gate.** Trava de disciplina por turno: cada prompt ganha um `turn_id`, e um turno estratégico só fecha se deixar um **Turn Receipt** desse id (heading `## Turn Receipt — <id>` ou token `TURN_ID=<id>` em `CONTEXT_LEDGER.md`/`AUDIT_LOG.md`). Senão, o `Stop` falha fechado (exit 2). **mtime não basta** (tocar arquivo não engana o gate) e **`stop_hook_active` não é bypass** (esgotada a auto-correção, grava `BREACH` e o `anchor-doctor` trava até o receipt). Turno exploratório de verdade? `/anchor-nochange` registra um receipt `nochange` e libera.
- **AUTO CAPTURE MODE.** Você conversa normal ("vamos priorizar X", "acho que Y, mas precisa validar", "mudei de ideia") e o agente **detecta e registra sozinho** — decisão, hipótese, evidência, mudança de direção — nos arquivos certos. Você **não precisa decorar slash command**: eles existem só como override manual.

## Instalação

Precisa de Node 18+. Na pasta do seu projeto de estratégia:

```bash
node /caminho/para/strategy-anchor-os/install-strategy-anchor.js --target .
```

Opções:

| Flag | O que faz |
|---|---|
| `--target <dir>` | pasta destino (padrão: diretório atual) |
| `--force` | sobrescreve arquivos existentes (sempre faz backup `.bak-<timestamp>` antes) |
| `--no-hooks` | não instala os hooks do Claude Code |
| `--dry-run` | mostra o que faria, sem escrever nada |

O instalador é **idempotente** e **não destrói** sua config: se você já tem `.claude/settings.json` com hooks próprios, eles são **preservados** (merge por evento, sem duplicar). Ao terminar, ele roda o `anchor-doctor` e mostra o resultado.

## Como usar (no Claude Code)

Abra a pasta no Claude Code. Todo início de sessão o hook injeta o estado atual. **No fluxo normal você só conversa** — o AUTO CAPTURE MODE detecta decisões/hipóteses/evidências/mudanças de direção na sua fala e registra nos arquivos certos sozinho. Os comandos abaixo são **overrides opcionais** (forçar ou ajustar um registro), nunca obrigatórios no dia a dia:

| Comando (override opcional) | Para quê |
|---|---|
| `/anchor-status` | onde estamos, fase, saúde do doctor |
| `/anchor-load` | reconstruir o entendimento só pelos arquivos |
| `/anchor-resume` | retomada completa (responde as 9 perguntas-chave) |
| `/anchor-decide <título>` | registrar uma decisão como ADR |
| `/anchor-hypo <hipótese>` | registrar/atualizar hipótese com Status |
| `/anchor-research` | registrar evidência com fonte/origem |
| `/anchor-phase` | avançar de fase com critério |
| `/anchor-handoff` | ritual de fim de sessão (escreve o HANDOFF) |
| `/anchor-nochange` | marcar um turno como exploratório/sem mudança (registra um Turn Receipt `nochange` e libera o gate) |

Rode o validador a qualquer momento:

```bash
node .strategy-anchor/tests/validate.js
# exit 0 = OK | 1 = warnings | 2 = FAIL-CLOSED (estado quebrado, conserte antes de avançar)
```

## Como funciona

- **Decidir (LLM):** o Claude pensa e **escreve** nos arquivos canônicos.
- **Validar (determinístico, sem LLM):** o `anchor-doctor` lê os arquivos e checa forma/existência/consistência. Quebrou invariante → exit 2.

Essa separação é a robustez: o validador olha o **estado real dos arquivos**, que o modelo pode não enxergar direito. Detalhe em [`templates/.strategy-anchor/system/METHOD.md`](templates/.strategy-anchor/system/METHOD.md).

Duas travas distintas, propositalmente:
- **anchor-doctor** valida o **estado** (arquivos existem, forma certa, consistência cruzada).
- **Turn Receipt Gate** valida a **disciplina por turno**: prompt estratégico tem que terminar com um **Turn Receipt** ligado ao `turn_id`, senão o `Stop` veta (exit 2). O `UserPromptSubmit` grava `runtime/current_turn.json` com o `turn_id`; o `Stop` procura o receipt (heading ou token `TURN_ID=<id>`). **mtime é só sinal auxiliar — não satisfaz o gate.** `stop_hook_active` não libera nada: esgotada a auto-correção (`MAX_RECOVERY`), grava `BREACH turno <id>` e para com `{"continue": false}`, e o `anchor-doctor` falha fechado até o receipt do `<id>` (a dívida persiste entre janelas).

### Fases (0-10)
Intake → Context Loading → Discovery → Brainstorm → Research → Hypothesis Mapping → Strategic Options → Decision → Execution Plan → Audit → Handoff/Resume.

### O ANCHOR LOOP (rodado automaticamente pelo agente)
A cada prompt estratégico: **LOAD → CLASSIFY → CHECK DRIFT → UPDATE → RESPOND → CHECKPOINT.** Quem roda isso é o agente, a partir da sua conversa natural (AUTO CAPTURE MODE) — não você via comando.

## Estrutura instalada

```
.strategy-anchor/
  system/      METHOD, PHASES, OPERATING_RULES, ANCHOR_LOOP, VALIDATION_PROTOCOL
  state/       STATE.md, CURRENT_PHASE.md, CONTEXT_LEDGER.md
  decisions/   DECISION_LOG.md + adr/ (ADRs append-only)
  hypotheses/  HYPOTHESES.md, RULES.md, REJECTED.md
  research/    RESEARCH_INDEX.md + raw/
  brainstorm/, execution/, handoffs/, audits/
  runtime/     current_turn.json (estado efêmero do Turn Receipt Gate: turn_id, status)
  templates/   modelos de ADR, hipótese, handoff...
  tests/       validate.js (anchor-doctor) + test_turn_gate.js + test_auto_capture.js
               + Long Context Torture Suite (test_large_prompt_hook, test_stop_recovery_gate,
                 test_turn_receipt_gate, test_multi_turn_natural_language, cold_resume_setup,
                 test_cold_resume_subject.md, test_context_poisoning_subject.md, expected_recall.json)
  hooks/       SessionStart, UserPromptSubmit, PreCompact, Stop, nochange
.claude/
  commands/    os 9 comandos /anchor-*
  settings.json (hooks)
CLAUDE.md      roteador curto + contrato do loop
```

## O que NÃO promete

Sem garantia absoluta. O enforcement determinístico cobre o **verificável por máquina** (arquivos existem, seções presentes, fase válida, hipótese com status, decisão com ADR, consistências cruzadas). A correção **semântica** (se o conteúdo registrado é "certo") continua sendo sua. O objetivo é tornar o esquecimento e a confusão hipótese/decisão **caros e visíveis**, não impossíveis.

## Validação

Este método foi validado em 4 camadas (determinística, 10 auditorias Claude, 10 críticas Codex CLI, teste real em pasta descartável). Relatórios em [`validation/`](validation/) — ver [`MULTI_AGENT_VALIDATION.md`](validation/MULTI_AGENT_VALIDATION.md).

## Inspiração (creditada)

BMAD Method (fases de topo de funil + "arquivo é a memória"), GitHub Spec Kit (Constitution + checkpoints), e context engineering da comunidade (CLAUDE.md roteador, memory bank, ADR append-only, hooks). Não copiamos as máquinas de dev/sprint.

## Licença

MIT.
