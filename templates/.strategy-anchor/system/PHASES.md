# PHASES — fases do Strategy Anchor OS

> O trabalho avança por fases numeradas. A fase atual vive em `state/CURRENT_PHASE.md`. Não pular fase sem critério de avanço atendido. Mudança de fase atualiza `CURRENT_PHASE.md` e registra no `CONTEXT_LEDGER.md`.

IDs válidos de fase: `0,1,2,3,4,5,6,7,8,9,10`. O validador (anchor-doctor) rejeita qualquer fase fora dessa lista (fail-closed).

> **AUTO CAPTURE MODE:** os slash commands citados em cada fase ("Override opcional") são apenas atalhos manuais. No uso normal, o agente captura e registra automaticamente a partir da conversa — você não precisa rodá-los.

## Por onde começar (modo inicial)

Num projeto novo, o usuário cola o **Start Prompt** (ver `README.md`). O agente detecta o modo inicial e entra na fase correspondente — o usuário **não precisa escolher a fase manualmente**. Mapa:

| Situação do usuário | Modo inicial | Fase de entrada |
|---|---|---|
| Perdido, ideia vaga | Brainstorm | 3 |
| Informação solta para organizar | Contexto | 1 (Context Loading) |
| Entender problema/público/mercado | Discovery | 2 |
| Validar com fontes antes de decidir | Research | 4 |
| Comparar caminhos estratégicos | Estratégia | 6 (Strategic Options) |
| Perto de bater o martelo | Decisão | 7 |
| Já decidiu, quer plano | Execução | 8 |
| Revisar estratégia pronta | Auditoria | 9 |
| Pasta vazia / nada ainda | Intake | 0 |

Depois da primeira passada, o ciclo não é linear (ver "Ciclo" no fim).

---

## Fase 0 — Intake
- **Objetivo:** capturar o pedido bruto e o problema/decisão central, sem resolver.
- **Entrada:** prompt inicial do usuário; contexto de negócio.
- **Saída:** problema declarado em STATE.md; escopo e restrições iniciais.
- **Arquivos obrigatórios:** `state/STATE.md`, `state/CONTEXT_LEDGER.md`.
- **Critério de avanço:** problema central e restrições escritos; ninguém confunde "o que é" com "o que vamos decidir".
- **Erro comum:** já começar a opinar/decidir sem registrar o problema.
- **Override opcional (auto-capture cobre o normal):** `/anchor-load` depois `/anchor-status`.
- **Subagente recomendado:** nenhum (curto).

## Fase 1 — Context Loading
- **Objetivo:** carregar todo o estado canônico e confirmar onde estamos.
- **Entrada:** arquivos canônicos existentes.
- **Saída:** confirmação de fase, decisões vigentes, hipóteses abertas, próximo passo.
- **Arquivos obrigatórios:** todos os de `state/`, `decisions/`, `hypotheses/`, `execution/`, `handoffs/`.
- **Critério de avanço:** o sistema consegue responder "onde estamos" só pelos arquivos.
- **Erro comum:** responder de memória/conversa em vez de ler os arquivos.
- **Override opcional (auto-capture cobre o normal):** `/anchor-load`.
- **Subagente recomendado:** nenhum.

## Fase 2 — Discovery
- **Objetivo:** entender o problema a fundo, mapear o que não se sabe.
- **Entrada:** problema declarado (Fase 0).
- **Saída:** perguntas-chave, premissas, stakeholders, restrições, lacunas de conhecimento.
- **Arquivos obrigatórios:** `state/STATE.md`, `hypotheses/HYPOTHESES.md` (premissas viram hipóteses), `research/RESEARCH_INDEX.md` (lacunas a pesquisar).
- **Critério de avanço:** as perguntas certas estão escritas; premissas registradas como hipóteses (não como verdade).
- **Erro comum:** tratar premissa como fato; pular direto para solução.
- **Override opcional (auto-capture cobre o normal):** `/anchor-hypo` para registrar premissas.
- **Subagente recomendado:** `Explore`/`general-purpose` para levantar contexto interno.

## Fase 3 — Brainstorm
- **Objetivo:** gerar opções/ideias amplas sem julgar (inspirado em BMAD CIS).
- **Entrada:** perguntas e premissas da Discovery.
- **Saída:** lista de ideias em `brainstorm/IDEAS.md`.
- **Arquivos obrigatórios:** `brainstorm/IDEAS.md`.
- **Critério de avanço:** volume suficiente de ideias; nada descartado ainda.
- **Erro comum:** convergir cedo demais; misturar ideia com decisão.
- **Ação recomendada:** registrar ideias em `brainstorm/IDEAS.md`; usar técnicas de divergência (sem slash command dedicado nesta fase).
- **Subagente recomendado:** `general-purpose` para variações.

## Fase 4 — Research
- **Objetivo:** buscar evidência para reduzir incerteza das hipóteses.
- **Entrada:** hipóteses abertas + lacunas.
- **Saída:** evidências em `research/RESEARCH_INDEX.md` (fonte, origem, data, confiança) e raw em `research/raw/`.
- **Arquivos obrigatórios:** `research/RESEARCH_INDEX.md`.
- **Critério de avanço:** hipóteses críticas têm evidência (a favor ou contra) registrada com fonte.
- **Erro comum:** pesquisa infinita; evidência sem fonte; não atualizar a hipótese após a evidência.
- **Override opcional (auto-capture cobre o normal):** `/anchor-research`.
- **Subagente recomendado:** subagentes Perplexity em paralelo (skill `pesquisa-perplexity`).

## Fase 5 — Hypothesis Mapping
- **Objetivo:** organizar o que é regra, o que é hipótese aberta, o que foi rejeitado.
- **Entrada:** evidências da Research.
- **Saída:** `HYPOTHESES.md` atualizado com status; promoções para `RULES.md`; rejeições para `REJECTED.md`.
- **Arquivos obrigatórios:** `hypotheses/RULES.md`, `hypotheses/HYPOTHESES.md`, `hypotheses/REJECTED.md`.
- **Critério de avanço:** cada hipótese crítica tem status (aberta/em teste/confirmada/rejeitada) e evidência ligada.
- **Erro comum:** promover hipótese a decisão sem ADR; apagar hipótese rejeitada.
- **Override opcional (auto-capture cobre o normal):** `/anchor-hypo`.
- **Subagente recomendado:** Hypothesis Auditor (na validação).

## Fase 6 — Strategic Options
- **Objetivo:** desenhar 2+ opções estratégicas reais com trade-offs.
- **Entrada:** regras confirmadas + hipóteses sustentadas.
- **Saída:** opções com prós/contras/risco em STATE.md ou doc de opções.
- **Arquivos obrigatórios:** `state/STATE.md`.
- **Critério de avanço:** existem opções comparáveis, não uma só pré-decidida.
- **Erro comum:** apresentar uma única opção disfarçada de análise.
- **Override opcional (auto-capture cobre o normal):** `/anchor-status` para checar base antes de optar.
- **Subagente recomendado:** `general-purpose` para steelman de cada opção.

## Fase 7 — Decision
- **Objetivo:** decidir e registrar de forma imutável.
- **Entrada:** opções da fase 6.
- **Saída:** ADR novo em `decisions/adr/` + linha em `decisions/DECISION_LOG.md`.
- **Arquivos obrigatórios:** `decisions/DECISION_LOG.md`, `decisions/adr/<arquivo>`.
- **Critério de avanço:** decisão tem ADR com contexto, alternativas, consequências, status `accepted`.
- **Erro comum:** decidir na conversa sem ADR; editar ADR aceito em vez de criar superseded.
- **Override opcional (auto-capture cobre o normal):** `/anchor-decide`.
- **Subagente recomendado:** Decision Log Auditor (na validação).

## Fase 8 — Execution Plan
- **Objetivo:** transformar a decisão em ações concretas.
- **Entrada:** decisão aceita.
- **Saída:** `execution/EXECUTION_PLAN.md` + `execution/NEXT_ACTIONS.md`.
- **Arquivos obrigatórios:** `execution/EXECUTION_PLAN.md`, `execution/NEXT_ACTIONS.md`.
- **Critério de avanço:** próximo passo concreto e dono definido.
- **Erro comum:** plano vago; NEXT_ACTIONS vazio.
- **Override opcional (auto-capture cobre o normal):** `/anchor-phase` para mover; editar NEXT_ACTIONS.
- **Subagente recomendado:** nenhum.

## Fase 9 — Audit
- **Objetivo:** checar integridade: contexto, decisões, hipóteses, drift.
- **Entrada:** estado atual.
- **Saída:** `audits/AUDIT_LOG.md` + `audits/DRIFT_LOG.md` atualizados.
- **Arquivos obrigatórios:** `audits/AUDIT_LOG.md`.
- **Critério de avanço:** anchor-doctor passa; nenhuma contradição aberta.
- **Erro comum:** pular auditoria; ignorar drift detectado.
- **Override opcional (auto-capture cobre o normal):** `/anchor-status`.
- **Subagente recomendado:** os 10 auditores (ver VALIDATION_PROTOCOL).

## Fase 10 — Handoff / Resume
- **Objetivo:** deixar o estado pronto para retomar em sessão nova sem histórico.
- **Entrada:** trabalho da sessão.
- **Saída:** `handoffs/HANDOFF.md` atualizado; STATE.md atualizado.
- **Arquivos obrigatórios:** `handoffs/HANDOFF.md`, `state/STATE.md`.
- **Critério de avanço:** uma sessão nova consegue responder onde estamos só lendo os arquivos.
- **Erro comum:** fechar sem atualizar handoff; confiar no auto-compact.
- **Override opcional (auto-capture cobre o normal):** `/anchor-handoff`.
- **Subagente recomendado:** nenhum.

---

## Ciclo
As fases não são estritamente lineares depois da primeira passada. Um novo input pode te levar de volta a Research (4) ou Hypothesis (5). O que importa: `CURRENT_PHASE.md` sempre reflete onde você está, e qualquer salto é registrado no `CONTEXT_LEDGER.md`.
