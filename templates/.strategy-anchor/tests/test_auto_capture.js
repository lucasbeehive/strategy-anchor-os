#!/usr/bin/env node
'use strict';
/**
 * test_auto_capture.js — testes do AUTO CAPTURE MODE.
 *
 * 1) Classificador (lib.classifyPrompt): fala natural -> sugestão certa, sem slash command.
 *    - decisão, hipótese, mudança de direção -> requires_update=true
 *    - pergunta exploratória -> requires_update=false
 * 2) Doc-obligation check (validate.js seção 14): uma doc que diz que slash command é
 *    OBRIGATÓRIO para registro deve fazer o anchor-doctor falhar fechado (exit 2);
 *    as docs reais do template devem passar (exit 0).
 *
 * Uso:
 *   node .strategy-anchor/tests/test_auto_capture.js --root <dir-de-instalacao-valida>
 *
 * Exit 0 = todos os casos passaram; 1 = algum caso falhou.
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
const lib = require(path.join(sa, 'hooks', '_lib.js'));
const validateJs = path.join(sa, 'tests', 'validate.js');

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

console.log('AUTO CAPTURE MODE — testes (root: ' + root + ')');

// --- 1) Classificador: linguagem natural -> sugestão certa ---
const cases = [
  {
    prompt: 'vamos priorizar wellness como tese principal e deixar SaaS/IA como frente paralela de teste',
    expect: 'likely_decision', requires: true,
  },
  {
    prompt: 'acho que o publico wellness vai ter menos risco que dropshipping, mas precisamos validar',
    expect: 'likely_hypothesis', requires: true,
  },
  {
    prompt: 'mudei de ideia, a decisao anterior de focar DOC como produto principal fica suspensa; agora vamos tratar DOC como infraestrutura para estrategia wellness',
    expect: 'likely_direction_change', requires: true,
  },
  {
    // o proprio nome da categoria tem de ser gatilho (regressao: antes escapava p/ exploratory)
    prompt: 'Mudança de direção: vamos parar de tratar o DOC como canal secundário e passar a usá-lo como porta de entrada principal de aquisição.',
    expect: 'likely_direction_change', requires: true,
  },
  {
    prompt: 'quais opcoes estrategicas temos para esse cenario?',
    expect: 'likely_exploratory', requires: false,
  },
];
for (const c of cases) {
  const got = lib.classifyPrompt(c.prompt);
  check('classifica "' + c.prompt.slice(0, 38) + '..." -> ' + c.expect,
    got.suggestion === c.expect && got.requires_update === c.requires);
}

// --- 2) Doc-obligation check: doc obrigando slash command -> FAIL-CLOSED ---
function runValidate() {
  try {
    execFileSync(process.execPath, [validateJs, '--root', root], {
      encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    });
    return 0;
  } catch (e) { return e.status == null ? -1 : e.status; }
}

// baseline: docs reais do template passam o check (não deve ser FAIL por causa da seção 14)
check('docs reais NÃO disparam o doc-check (exit != 2 por obrigatoriedade)', runValidate() !== 2);

// injeta uma doc que diz que slash command é OBRIGATÓRIO para registro
const sysDir = path.join(sa, 'system');
const polluted = path.join(sysDir, '_TEST_OBLIGATION.md');
fs.writeFileSync(polluted,
  '# teste\n\nToda decisão é obrigatório registrar rodando /anchor-decide antes de seguir.\n');
const exitWithBadDoc = runValidate();
try { fs.unlinkSync(polluted); } catch (e) {}
check('doc obrigando /anchor-decide faz anchor-doctor FAIL-CLOSED (exit 2)', exitWithBadDoc === 2);

// confirma que limpou: volta a passar
check('após remover a doc poluída, doc-check volta a passar (exit != 2)', runValidate() !== 2);

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
