#!/usr/bin/env node
'use strict';
/**
 * PreCompact hook — antes de compactar o contexto, lembra de persistir o estado.
 * A compactação é o momento de maior risco de perda: o que não estiver nos arquivos
 * vira fumaça. Emite um aviso forte para escrever HANDOFF.md e STATE.md antes.
 */
const lib = require('./_lib.js');
try {
  lib.readStdin();
  const msg = [
    'STRATEGY ANCHOR — PRÉ-COMPACTAÇÃO.',
    'Antes de perder o histórico desta janela, garanta que o estado está NOS ARQUIVOS:',
    '1. state/STATE.md atualizado (fase, último passo, decisões, open questions).',
    '2. handoffs/HANDOFF.md reescrito (onde estamos, decisões vigentes/substituídas, hipóteses abertas/rejeitadas, próximo passo, o que não esquecer).',
    '3. Decisões novas viraram ADR; hipóteses novas estão em HYPOTHESES.md com Status.',
    'A conversa não é a fonte da verdade. Os arquivos são.',
  ].join('\n');
  lib.emitContext('PreCompact', msg);
} catch (e) {
  // fail-soft
}
process.exit(0);
