# Strategy Anchor OS — METHOD

> Método instalável para usar Claude Code como workspace de ESTRATÉGIA (marketing, produto, comercial, operação, growth, GTM, PM, decisão executiva), com contexto persistente e travas duras. Não é framework de desenvolvimento de software.

## Problema que resolve

Em projetos longos com IA, a conversa não segura contexto: a IA esquece decisões, confunde hipótese com decisão, perde a fase em que está e começa a responder como conversa solta. Este método externaliza a memória para arquivos canônicos e impõe um loop obrigatório a cada interação estratégica.

## Princípio central

1. **A conversa NÃO é a fonte da verdade. Os arquivos canônicos são.**
2. Toda decisão, hipótese, evidência, dúvida e próximo passo precisa estar registrado em arquivo.
3. O sistema precisa sempre saber: onde está, em qual fase está, qual é o próximo passo.
4. **Fail-closed:** se não conseguir provar o estado a partir dos arquivos, falha (alerta e bloqueia o avanço) em vez de improvisar.

## Como começar um projeto novo (entry path)

O caminho de entrada é o **Start Prompt** (texto pronto em `README.md`, seção "Como começar um novo projeto") — não um slash command. O usuário cria a pasta, instala, abre o Claude Code e cola o Start Prompt com três campos (Tema / Contexto inicial / Objetivo). O agente então:

1. roda o ANCHOR LOOP e lê os arquivos canônicos; detecta se o projeto está **vazio**;
2. classifica o **modo inicial** a partir da fala — Brainstorm (fase 3), Contexto (1), Discovery (2), Research (4), Estratégia (6), Decisão (7), Execução (8), Auditoria (9); pasta vazia → **Fase 0 (Intake)**;
3. faz no máximo 5 perguntas de calibração (menos, se já houver contexto suficiente);
4. registra automaticamente contexto, fase, hipóteses, dúvidas, próximos passos e o Turn Receipt;
5. **não trata hipótese como decisão.**

O usuário **não precisa conhecer as fases antes de começar** — a classificação do modo inicial é trabalho do agente. `/anchor-start` é apenas um atalho opcional que carrega esse mesmo fluxo.

## Como funciona (resumo)

- **AUTO CAPTURE MODE é o fluxo padrão:** o usuário conversa em linguagem natural e o agente detecta e registra decisões, hipóteses, evidências, mudanças de direção e ações sozinho — sem o usuário precisar lembrar de slash command. Os comandos `/anchor-*` são apenas overrides manuais / emergência.
- A cada prompt estratégico, roda o **ANCHOR LOOP** (ver `ANCHOR_LOOP.md`): LOAD, CLASSIFY, CHECK DRIFT, UPDATE, RESPOND, CHECKPOINT.
- O trabalho avança por **FASES** (ver `PHASES.md`): Intake -> Context Loading -> Discovery -> Brainstorm -> Research -> Hypothesis Mapping -> Strategic Options -> Decision -> Execution Plan -> Audit -> Handoff/Resume.
- As **REGRAS DURAS** (ver `OPERATING_RULES.md`) governam decisões, hipóteses, evidências e mudanças de fase.
- Um **validador determinístico** (`tests/validate.js`, o "anchor-doctor") checa invariantes e falha fechado. Hooks do Claude Code injetam estado e o loop a cada sessão/prompt.

## Camadas (decide vs validate)

- **Camada de decisão (LLM):** o Claude pensa, propõe e ESCREVE nos arquivos canônicos.
- **Camada de validação (determinística, sem LLM):** o anchor-doctor lê os arquivos e verifica forma/existência/consistência. Se quebrar invariante, sai com código de erro. Essa separação é o que dá robustez: o validador avalia o estado real dos arquivos, que o modelo pode não ver corretamente.

Onde cada hook age (seja honesto sobre o que é bloqueio vs alerta):
- `SessionStart` e `UserPromptSubmit`: **injetam** o estado + o resultado do anchor-doctor no contexto. Um estado FAIL-CLOSED fica VISÍVEL antes da resposta, mas esses hooks não cancelam o prompt (fail-soft, para não travar você no meio de uma correção). O `UserPromptSubmit` também **abre o Turn Update Gate** (grava `runtime/current_turn.json`).
- `Stop`: ao fim do turno, **bloqueia de verdade** (exit 2) em DOIS casos: (a) anchor-doctor FAIL-CLOSED (estado quebrado); (b) **Turn Receipt Gate** — o prompt foi classificado como estratégico mas NÃO há **Turn Receipt** deste turno (mtime sozinho não conta). Em ambos, o agente é forçado a agir antes de encerrar/avançar. `stop_hook_active` não é bypass: esgotada a auto-correção (`MAX_RECOVERY`), o Stop grava `BREACH turno <id>` e para com `{"continue": false}` (nunca exit 0 silencioso), e o doctor fica fail-closed até o receipt do `<id>`.
- `PreCompact`: injeta o estado antes da compactação para não perder a âncora.
Ou seja: o bloqueio determinístico forte vive no `Stop` e no próprio `validate.js` (que qualquer comando/CLAUDE.md manda rodar); os demais hooks são guardrail visível. A disciplina de registrar no momento certo continua sendo do agente — mas o Turn Update Gate a torna cobrável por máquina.

### anchor-doctor vs Turn Update Gate (duas travas distintas)
- **anchor-doctor (`validate.js`)** valida o **ESTADO**: os arquivos existem, estão na forma certa e são consistentes entre si. Pode passar mesmo num turno em que nada mudou, porque o estado anterior continua válido.
- **Turn Receipt Gate** valida a **DISCIPLINA POR TURNO**: se o prompt parece estratégico, o turno tem de terminar com um **Turn Receipt** ligado ao `turn_id` (heading `## Turn Receipt — <id>` ou token `TURN_ID=<id>` em `CONTEXT_LEDGER.md`/`AUDIT_LOG.md`). Fecha a lacuna de "o agente respondeu algo estratégico sem registrar e o doctor passou porque o estado velho ainda fechava". **Tocar arquivo (mtime) não satisfaz o gate** — só o receipt prova o registro.
- O gate usa heurística simples (sinais como decisão, hipótese, evidência, pesquisa, mudança de direção, plano, próximo passo, "vamos fazer", "decidimos", "muda", produto, marketing, GTM, etc.). Se um turno realmente não exige mudança (pergunta exploratória, comando técnico), use `/anchor-nochange` para marcá-lo — isso libera o gate e deixa rastro em `audits/AUDIT_LOG.md`. NUNCA use `/anchor-nochange` para decisão, hipótese, evidência ou mudança de direção.
- O `validate.js` só **avisa** (WARN) se o gate ficar pendente velho demais; quem **bloqueia** é o `Stop`.

## O que este método NÃO promete

Não promete garantia absoluta. O enforcement determinístico cobre o que é verificável por máquina: existência dos arquivos, forma das seções, fase válida, hipótese sem status, decisão sem ADR. A correção semântica fina (se o conteúdo registrado é "certo") continua dependendo de você revisar. O objetivo é tornar o esquecimento e a confusão hipótese/decisão CAROS e VISÍVEIS, não impossíveis.

## Inspiração (creditada)

- **BMAD Method (Core + CIS):** inspiração para as fases de topo de funil (Discovery, Brainstorm, Research, Hypothesis), e para a ideia de "arquivo é a memória". Não copiamos a máquina de dev/sprint.
- **GitHub Spec Kit:** inspiração apenas para a ideia de Constitution (princípios não-negociáveis) e fases com checkpoint humano. Não adotamos plan/tasks/implement de software.
- **Context engineering da comunidade:** CLAUDE.md curto que roteia, memory bank, ADR append-only, STATE file, separação rules/hypotheses/rejected, ritual de handoff, hooks SessionStart/PreCompact.

Fontes consolidadas no `research/RESEARCH_INDEX.md` do repositório do método.

## Mapa de arquivos canônicos

| Arquivo | Papel |
|---|---|
| `CLAUDE.md` (raiz) | Roteador + contrato do loop. Curto. |
| `state/STATE.md` | Snapshot do agora: fase, feito, em andamento, travado, última decisão, próximo passo. |
| `state/CURRENT_PHASE.md` | A fase atual (id + nome) e critério de avanço. |
| `state/CONTEXT_LEDGER.md` | Livro-razão append-only de mudanças de contexto. |
| `decisions/DECISION_LOG.md` | Índice de todas as decisões e seus status. |
| `decisions/adr/` | Um ADR por decisão que dói reverter (append-only, superseded). |
| `hypotheses/RULES.md` | Crenças confirmadas, aplicadas por padrão. |
| `hypotheses/HYPOTHESES.md` | Hipóteses abertas, com status e evidência. |
| `hypotheses/REJECTED.md` | Hipóteses invalidadas (não somem). |
| `research/RESEARCH_INDEX.md` | Evidências com fonte/origem/data/confiança. |
| `brainstorm/IDEAS.md` | Ideias geradas, não filtradas. |
| `execution/NEXT_ACTIONS.md` | Próximas ações concretas. |
| `execution/EXECUTION_PLAN.md` | Plano de execução por fase/owner. |
| `handoffs/HANDOFF.md` | Estado para retomar em sessão nova. |
| `audits/AUDIT_LOG.md` | Auditorias e checagens. |
| `audits/DRIFT_LOG.md` | Contradições detectadas e como foram resolvidas. |
| `audits/VALIDATION_REPORT.md` | Resultado da validação do método. |
| `runtime/current_turn.json` | Estado efêmero do Turn Update Gate (não é canônico; o próximo prompt o recria). |

Ver `INSTALLATION.md` para instalação e `VALIDATION_PROTOCOL.md` para o protocolo de validação.
