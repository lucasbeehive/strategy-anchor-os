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

  // TURN UPDATE GATE (fechamento): se o prompt deste turno foi classificado como
  // estratégico (requires_update=true) e NENHUM arquivo canônico foi tocado depois
  // do timestamp do prompt, falha fechado. O agente deve registrar nos arquivos ou
  // marcar explicitamente o turno como exploratório (/anchor-nochange).
  const turn = lib.readCurrentTurn(root);
  if (turn && turn.requires_update === true) {
    const since = typeof turn.timestamp_ms === 'number'
      ? turn.timestamp_ms
      : (Date.parse(turn.timestamp || '') || 0);
    const updated = lib.anyCanonUpdatedAfter(root, since);
    if (!updated) {
      const sug = turn.suggestion && turn.suggestion !== 'likely_exploratory' ? turn.suggestion : 'estratégico';
      // Mensagem dirigida ao CLAUDE (não ao usuário): AUTO CAPTURE MODE é o padrão.
      // Nunca instruir o usuário a rodar comando manual — a captura é automática.
      process.stderr.write(
        'TURN UPDATE GATE: este turno parece ' + sug + ', mas nenhum arquivo canônico foi atualizado.\n' +
        'Você (Claude) deve retomar a resposta e atualizar automaticamente os arquivos canônicos apropriados (AUTO CAPTURE MODE). Não peça para o usuário rodar comando manual.\n' +
        'Se foi realmente só exploração, registre a dúvida/hipótese relevante que surgiu nos arquivos certos.\n'
      );
      process.exit(2);
    }
  }
} catch (e) {
  // fail-soft
}
process.exit(0);
