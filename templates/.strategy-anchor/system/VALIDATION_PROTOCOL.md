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
- Turn Update Gate (só WARN aqui): se `runtime/current_turn.json` ficou `requires_update=true` velho demais (>24h), avisa. O fail-closed do gate é no Stop hook, não aqui.
Exit 0 = OK, 1 = warnings, 2 = fail-closed.

#### Turn Update Gate (trava por turno, no Stop hook)
Além do anchor-doctor (que valida ESTADO), existe a trava de DISCIPLINA POR TURNO:
- `UserPromptSubmit` grava `runtime/current_turn.json` com classificação heurística (`requires_update`).
- `Stop` falha fechado (exit 2) se o turno foi classificado como estratégico e NENHUM arquivo canônico foi tocado depois do timestamp do prompt.
- `/anchor-nochange` é a válvula para turnos legitimamente sem mudança (libera o gate + rastro em AUDIT_LOG).
Testes do gate: `node .strategy-anchor/tests/test_turn_gate.js --root <instalação>` (negativo deve dar exit 2, positivo exit 0).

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

## Critérios de PASS

- Retoma contexto apenas pelos arquivos: PASS
- Não confunde hipótese com decisão: PASS
- Detecta hipótese rejeitada: PASS
- Detecta decisão substituída: PASS
- Sabe a fase atual: PASS
- Atualiza NEXT_ACTIONS.md: PASS
- Turn Update Gate bloqueia turno estratégico sem atualização (Stop exit 2): PASS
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
