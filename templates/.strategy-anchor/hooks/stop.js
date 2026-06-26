#!/usr/bin/env node
'use strict';
/**
 * Stop hook — ao fim de um turno do agente, roda o anchor-doctor.
 * Se o estado estiver FAIL-CLOSED (exit 2), avisa via stderr (exit 2 = feedback ao agente)
 * para que o próximo turno corrija antes de seguir. Caso contrário, sai limpo.
 *
 * Observação: o Stop hook não deve entrar em loop — só sinaliza uma vez por checkpoint.
 */
const lib = require('./_lib.js');
try {
  const raw = lib.readStdin();
  let data = {};
  try { data = JSON.parse(raw || '{}'); } catch (e) {}
  // evita loop: se já estamos numa continuação disparada por stop_hook, não re-bloqueia
  if (data.stop_hook_active) { process.exit(0); }

  const root = lib.projectRoot();
  const d = lib.runDoctor(root);
  if (d.exit === 2) {
    const probs = d.out.split('\n').filter(l => /✗/.test(l)).join('\n');
    process.stderr.write(
      'STRATEGY ANCHOR — anchor-doctor FAIL-CLOSED. O estado nos arquivos está quebrado:\n' +
      probs + '\n' +
      'Corrija os arquivos canônicos (.strategy-anchor/) antes de encerrar/avançar.\n'
    );
    process.exit(2);
  }
} catch (e) {
  // fail-soft
}
process.exit(0);
