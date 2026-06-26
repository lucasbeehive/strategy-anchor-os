#!/usr/bin/env node
'use strict';
/**
 * UserPromptSubmit hook — antes de cada prompt do usuário, reinjeta a âncora:
 * fase atual, próximo passo e o lembrete do ANCHOR LOOP. Mantém o agente ancorado
 * mesmo em conversas longas. Fail-soft (nunca bloqueia o prompt).
 */
const lib = require('./_lib.js');
try {
  lib.readStdin();
  const root = lib.projectRoot();
  // includeDoctor: o estado do anchor-doctor entra em TODO prompt, para que um
  // estado FAIL-CLOSED fique visível ANTES de o agente responder (não só no Stop).
  const ctx = lib.buildContext(root, { includeDoctor: true, includeNext: false });
  lib.emitContext('UserPromptSubmit', ctx);
} catch (e) {
  // fail-soft
}
process.exit(0);
