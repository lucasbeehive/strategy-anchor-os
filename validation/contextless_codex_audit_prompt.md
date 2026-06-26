# Auditoria externa sem contexto — Strategy Anchor OS

Você é um auditor independente. NÃO tem contexto de nenhuma conversa anterior.
Avalie SOMENTE a instalação real na pasta:

  C:\Users\LUCAS\Downloads\EMBEDED FINANCE ESTRATEGIA

Use apenas os arquivos que existem nessa pasta. Não invente arquivos.

Verifique e responda de forma OBJETIVA e CURTA:

1. PASS ou FAIL geral da instalação.
2. Arquivos obrigatórios faltando (se houver).
3. Hooks do Claude Code faltando (esperados: user_prompt_submit.js, stop.js, nochange.js, session_start.js, pre_compact.js, _lib.js em .strategy-anchor/hooks/).
4. Testes faltando (esperados em .strategy-anchor/tests/: validate.js, test_auto_capture.js, test_turn_gate.js, test_turn_receipt_gate.js, test_stop_recovery_gate.js, test_large_prompt_hook.js, test_multi_turn_natural_language.js).
5. Documentação faltando (esperada em .strategy-anchor/system/: METHOD.md, ANCHOR_LOOP.md, OPERATING_RULES.md, PHASES.md, VALIDATION_PROTOCOL.md).
6. A instalação contém o **Turn Receipt Contract**? (procure por "Turn Receipt", "current_turn.json", "turn_id", "requires_update" nos hooks .strategy-anchor/hooks/_lib.js e stop.js)
7. A instalação contém a **Long Context Torture Suite**? (procure por test_large_prompt_hook.js, test_multi_turn_natural_language.js, test_stop_recovery_gate.js, e por "BREACH" / "current_turn" no validate.js)

Responda no formato:
VEREDITO: PASS|FAIL
ARQUIVOS_FALTANDO: ...
HOOKS_FALTANDO: ...
TESTES_FALTANDO: ...
DOC_FALTANDO: ...
TURN_RECEIPT_CONTRACT: SIM|NAO
LONG_CONTEXT_TORTURE_SUITE: SIM|NAO
JUSTIFICATIVA: (2-4 linhas)
