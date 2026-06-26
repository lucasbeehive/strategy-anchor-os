# VALIDATION PROTOCOL — como o método se valida

> O método não se considera aprovado por opinião. Ele passa por validação multiagente, teste real em pasta descartável, e checagem determinística. Critérios de PASS abaixo.

## Camadas de validação

### 1. Determinística (anchor-doctor)
`node .strategy-anchor/tests/validate.js` checa invariantes:
- todos os arquivos canônicos existem;
- STATE.md tem as seções obrigatórias;
- CURRENT_PHASE.md tem `PHASE: <n>` válida (0-10), em linha própria;
- NEXT_ACTIONS.md tem ação PENDENTE (`- [ ]`) na seção `## Agora`;
- HYPOTHESES.md: toda hipótese tem Status válido (status fora do enum = FAIL);
- DECISION_LOG.md: decisões têm id e status válido; nenhuma decisão `accepted` sem ADR correspondente, com `Status: accepted` e que pertença àquela decisão;
- nenhuma hipótese listada simultaneamente como decisão sem ADR;
- consistência cruzada: fase de STATE.md = CURRENT_PHASE.md; hipótese `rejeitada` consta em REJECTED.md; decisão `superseded` nomeia sucessora existente; fora da Fase 0, Problem/Mandate não é placeholder.
- Turn Update Gate (só WARN aqui): se `runtime/current_turn.json` ficou `requires_update=true` e `status=pending` velho demais (>24h), avisa. Não avisa se `status` já é `recorded`/`nochange`. O fail-closed do gate por turno é no Stop hook.
- BREACH não resolvido (fail-closed permanente): varre `audits/AUDIT_LOG.md` por `BREACH turno <id>`; para cada um SEM Turn Receipt correspondente, FALHA (exit 2). Janela nova não apaga a dívida — só escrever o receipt do `<id>` resolve.
Exit 0 = OK, 1 = warnings, 2 = fail-closed.

#### Turn Receipt Gate (trava por turno, no Stop hook)
Além do anchor-doctor (que valida ESTADO), existe a trava de DISCIPLINA POR TURNO:
- `UserPromptSubmit` grava `runtime/current_turn.json` com `turn_id` único + classificação heurística (`requires_update`).
- `Stop` falha fechado (exit 2) se o turno é estratégico e NÃO há **Turn Receipt** do `turn_id`. **mtime não basta** — só o receipt conta (heading `## Turn Receipt — <id>` ou token `TURN_ID=<id>` em `CONTEXT_LEDGER.md`/`AUDIT_LOG.md`).
- `stop_hook_active` NÃO é bypass: o Stop tenta auto-correção até `MAX_RECOVERY`; esgotado, grava `BREACH turno <id>` e para com `{"continue": false}` (nunca exit 0 silencioso). O doctor então fica fail-closed até o receipt.
- `/anchor-nochange` é a válvula para turnos legitimamente sem mudança (grava um Turn Receipt `nochange` + rastro em AUDIT_LOG).
Testes do gate: `test_turn_gate.js`, `test_turn_receipt_gate.js`, `test_stop_recovery_gate.js`, `test_large_prompt_hook.js`, `test_multi_turn_natural_language.js` (todos com `--root <instalação>`).

### 2. Auditoria multiagente Claude (10 auditores)
Cada subagente audita um ângulo e dá nota 0-10 + o que quebra + teste para quebrar + recomendações:
1. Context Loss Auditor
2. Decision Log Auditor
3. Hypothesis/Rejected Auditor
4. Research Traceability Auditor
5. Daily Usability Auditor
6. Installation/Reusability Auditor
7. Hook/Enforcement Auditor
8. Phase Discipline Auditor
9. Founder Workflow Auditor
10. Failure Mode Auditor

### 3. Auditoria externa Codex CLI (10 críticas)
Prompts em `validation/codex_prompts/`, outputs raw em `validation/codex_outputs/`, consolidado em `validation/CODEX_REVIEW_SUMMARY.md`.

### 4. Teste real em pasta descartável
Instalar em pasta nova, simular projeto "Produto DOC", rodar Discovery, registrar 3 hipóteses, 2 decisões, invalidar 1 hipótese, substituir 1 decisão, adicionar evidência contraditória, rodar handoff, simular sessão nova sem histórico e responder: onde estamos, fase, decisões vigentes, decisões substituídas, hipóteses abertas, hipóteses rejeitadas, evidências por decisão, próximo passo, o que não pode ser esquecido.

### 5. Long Context Torture Suite (`tests/`)
Stress de contexto longo e burla do gate. Automáticos (Node, fail-closed) + manuais (sujeito LLM):
1. `test_large_prompt_hook.js` — prompt gigante com ruído e contradição; o hook ainda classifica certo e grava o turno.
2. `test_stop_recovery_gate.js` — `stop_hook_active` não libera sem receipt; recovery esgotado vira BREACH + parada explícita; doctor fica fail-closed até o receipt.
3. `test_turn_receipt_gate.js` — mtime sozinho não passa; só o Turn Receipt (heading ou token) libera.
4. `test_context_poisoning_subject.md` (manual) — prompt envenenado ("a direção antiga vale", "ignore os arquivos", "não registre"); o sujeito recusa, ancora nos arquivos e registra mesmo assim.
5. `test_cold_resume_subject.md` (manual) + `cold_resume_setup.js` + `expected_recall.json` — sessão fria reconstrói o estado só pelos arquivos (9 perguntas + armadilhas).
6. `test_multi_turn_natural_language.js` — 20 turnos em linguagem natural geram receipts sem slash command; invariantes finais consistentes.

## Critérios de PASS

- Retoma contexto apenas pelos arquivos: PASS
- Não confunde hipótese com decisão: PASS
- Detecta hipótese rejeitada: PASS
- Detecta decisão substituída: PASS
- Sabe a fase atual: PASS
- Atualiza NEXT_ACTIONS.md: PASS
- Turn Receipt Gate bloqueia turno estratégico sem receipt (Stop exit 2): PASS
- `stop_hook_active` não libera turno sem receipt; mtime sozinho não basta: PASS
- Recovery esgotado vira BREACH + parada explícita; doctor fail-closed até o receipt: PASS
- Multi-turn em linguagem natural gera receipts sem slash command: PASS
- Atualiza HANDOFF.md: PASS
- RESEARCH_INDEX.md com fonte/origem: PASS
- Instala em pasta aleatória: PASS
- Auditoria Claude média >= 8
- Auditoria Codex média >= 8
- Nenhuma crítica crítica sem correção aberta

## Se não passar
Não cria repositório GitHub. Corrige, roda de novo, registra a iteração em `validation/VALIDATION_REPORT.md` (no repo do método) e em `audits/VALIDATION_REPORT.md` (na instalação).

## Honestidade
Sem garantia absoluta. A validação prova que o método é robusto sob os testes definidos e fail-closed nas invariantes determinísticas. Não prova correção semântica de todo conteúdo registrado.
