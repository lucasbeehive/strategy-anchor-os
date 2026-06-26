#!/usr/bin/env node
'use strict';
/**
 * SessionStart hook — injeta o estado atual + saúde do anchor-doctor no início da sessão.
 * Nunca bloqueia (exit 0); só fornece contexto. Fail-soft: se algo falhar, sai limpo.
 */
const lib = require('./_lib.js');
try {
  lib.readStdin();
  const root = lib.projectRoot();
  const ctx = lib.buildContext(root, { includeDoctor: true, includeNext: true, includeHandoff: true });
  lib.emitContext('SessionStart', ctx);
} catch (e) {
  // fail-soft: não derruba a sessão por erro de hook
}
process.exit(0);
