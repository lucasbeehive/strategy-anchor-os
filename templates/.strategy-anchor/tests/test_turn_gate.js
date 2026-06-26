#!/usr/bin/env node
'use strict';
/**
 * test_turn_gate.js — testes do Turn Update Gate (negativo + positivo).
 *
 * Roda o Stop hook (hooks/stop.js) contra uma instalação real e verifica:
 *   NEGATIVO: requires_update=true e NENHUM canônico tocado depois do prompt -> exit 2.
 *   POSITIVO: requires_update=true e um canônico tocado depois do prompt   -> exit 0.
 *
 * Uso:
 *   node .strategy-anchor/tests/test_turn_gate.js --root <dir-de-instalacao-valida>
 *
 * O <dir> precisa estar com anchor-doctor exit 0 (senão o Stop falha por estado,
 * não pelo gate). Exit 0 = ambos os casos passaram; 1 = algum caso falhou.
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
const stopJs = path.join(sa, 'hooks', 'stop.js');
const ctPath = path.join(sa, 'runtime', 'current_turn.json');
const canonForTouch = path.join(sa, 'execution', 'NEXT_ACTIONS.md');

function runStop() {
  // retorna o exit code do Stop hook (0 ou 2)
  try {
    execFileSync(process.execPath, [stopJs], {
      input: '{}',
      env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return 0;
  } catch (e) {
    return e.status == null ? -1 : e.status;
  }
}

function writeTurn(obj) {
  fs.mkdirSync(path.dirname(ctPath), { recursive: true });
  fs.writeFileSync(ctPath, JSON.stringify(obj, null, 2) + '\n');
}

function setMtime(file, ms) {
  const t = ms / 1000;
  fs.utimesSync(file, t, t);
}

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

if (!fs.existsSync(stopJs)) {
  console.error('FAIL: stop hook não encontrado em ' + stopJs);
  process.exit(1);
}

console.log('Turn Update Gate — testes (root: ' + root + ')');

// --- NEGATIVO: turno estratégico sem nenhum canônico tocado depois do prompt ---
// Coloca o timestamp do prompt no FUTURO em relação às mtimes atuais dos arquivos,
// garantindo que nenhum canônico aparece como "tocado depois".
const future = Date.now() + 60 * 60 * 1000; // +1h
writeTurn({
  timestamp: new Date(future).toISOString(),
  timestamp_ms: future,
  prompt_hash: 'test',
  prompt_summary: 'decisao estrategica de teste',
  strategic_likely: true,
  reason: 'teste negativo',
  requires_update: true,
});
check('negativo: Stop sai exit 2 (nenhum canônico atualizado)', runStop() === 2);

// --- POSITIVO: mesmo turno, mas agora um canônico é tocado DEPOIS do prompt ---
const past = Date.now() - 60 * 60 * 1000; // -1h (prompt no passado)
writeTurn({
  timestamp: new Date(past).toISOString(),
  timestamp_ms: past,
  prompt_hash: 'test',
  prompt_summary: 'decisao estrategica de teste',
  strategic_likely: true,
  reason: 'teste positivo',
  requires_update: true,
});
// toca NEXT_ACTIONS.md com mtime DEPOIS do timestamp do prompt
setMtime(canonForTouch, Date.now());
check('positivo: Stop sai exit 0 (NEXT_ACTIONS atualizado após o prompt)', runStop() === 0);

// limpeza: remove o current_turn.json de teste para não poluir a instalação
try { fs.unlinkSync(ctPath); } catch (e) {}

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
