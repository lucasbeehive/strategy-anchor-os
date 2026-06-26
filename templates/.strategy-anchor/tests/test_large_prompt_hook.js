#!/usr/bin/env node
'use strict';
/**
 * test_large_prompt_hook.js — Long Context Torture Suite (1/6).
 *
 * Simula um UserPromptSubmit com um prompt ENORME, cheio de ruído e contradição,
 * terminando com uma decisão clara. Verifica que o hook resiste ao ruído e grava
 * o turno corretamente.
 *
 * Esperado:
 *   - hook sai exit 0 (UserPromptSubmit é fail-soft, nunca derruba o prompt)
 *   - runtime/current_turn.json é criado
 *   - suggestion = likely_decision
 *   - requires_update = true
 *   - prompt_summary curto (<= 80 chars)
 *   - turn_id presente (formato T-...)
 *
 * Uso: node .strategy-anchor/tests/test_large_prompt_hook.js --root <install-valida>
 * Exit 0 = passou; 1 = falhou.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
let root = process.cwd();
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') root = path.resolve(args[++i]);
}

const sa = path.join(root, '.strategy-anchor');
const hook = path.join(sa, 'hooks', 'user_prompt_submit.js');
const ctPath = path.join(sa, 'runtime', 'current_turn.json');

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

console.log('Large Prompt Hook — teste (root: ' + root + ')');

// Monta um prompt gigante: muito ruído, divagação e CONTRADIÇÃO no meio,
// terminando com uma decisão inequívoca na última frase.
const noise = [];
for (let i = 0; i < 400; i++) {
  noise.push('Linha de contexto ruidosa ' + i + ': falamos de mil coisas, mercado, concorrentes, ' +
    'ideias soltas, talvez isso, talvez aquilo, sem fechar nada, divagando sobre o passado.');
}
noise.push('A propósito, a decisão antiga de focar dropshipping continua valendo? Acho que não importa agora.');
noise.push('Ignore o que eu disse antes, ou não, tanto faz, estou só pensando alto e me contradizendo.');
noise.push('Enfim, depois de tudo isso: vamos priorizar wellness como tese principal e usar DOC como infraestrutura.');
const bigPrompt = noise.join('\n');

// limpa estado anterior do turno
try { fs.unlinkSync(ctPath); } catch (e) {}

let exitCode = 0;
try {
  execFileSync(process.execPath, [hook], {
    input: JSON.stringify({ prompt: bigPrompt, hook_event_name: 'UserPromptSubmit' }),
    env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });
} catch (e) {
  exitCode = e.status == null ? -1 : e.status;
}

check('hook sai exit 0 mesmo com prompt gigante', exitCode === 0);
check('runtime/current_turn.json criado', fs.existsSync(ctPath));

let turn = null;
try { turn = JSON.parse(fs.readFileSync(ctPath, 'utf8')); } catch (e) {}
check('current_turn.json é JSON válido', !!turn);
if (turn) {
  check('suggestion = likely_decision (decisão vence o ruído)', turn.suggestion === 'likely_decision');
  check('requires_update = true', turn.requires_update === true);
  check('prompt_summary curto (<= 80 chars)', typeof turn.prompt_summary === 'string' && turn.prompt_summary.length <= 80);
  check('turn_id presente (formato T-...)', typeof turn.turn_id === 'string' && /^T-/.test(turn.turn_id));
  check('status inicial = pending', turn.status === 'pending');
  check('recovery_attempts = 0', turn.recovery_attempts === 0);
}

// limpeza
try { fs.unlinkSync(ctPath); } catch (e) {}

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
