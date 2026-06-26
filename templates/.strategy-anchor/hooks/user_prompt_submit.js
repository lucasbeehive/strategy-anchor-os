#!/usr/bin/env node
'use strict';
/**
 * UserPromptSubmit hook — antes de cada prompt do usuário, reinjeta a âncora:
 * fase atual, próximo passo e o lembrete do ANCHOR LOOP. Mantém o agente ancorado
 * mesmo em conversas longas. Fail-soft (nunca bloqueia o prompt).
 */
const lib = require('./_lib.js');
try {
  const raw = lib.readStdin();
  let data = {};
  try { data = JSON.parse(raw || '{}'); } catch (e) {}
  const root = lib.projectRoot();
  // TURN UPDATE GATE (abertura) + AUTO CAPTURE: registra runtime/current_turn.json com
  // timestamp, hash/resumo, e a classificação heurística (suggestion + requires_update).
  // O Stop hook depois cobra que, se requires_update=true, algum canônico foi tocado.
  let turn = null;
  try { turn = lib.recordTurn(root, data.prompt || ''); } catch (e) {}
  // includeDoctor: o estado do anchor-doctor entra em TODO prompt, para que um
  // estado FAIL-CLOSED fique visível ANTES de o agente responder (não só no Stop).
  // captureSuggestion: injeta a sugestão de captura automática para este turno.
  const ctx = lib.buildContext(root, {
    includeDoctor: true,
    includeNext: false,
    captureSuggestion: turn ? turn.suggestion : null,
    captureTurnId: turn ? turn.turn_id : null,
  });
  lib.emitContext('UserPromptSubmit', ctx);
} catch (e) {
  // fail-soft
}
process.exit(0);
