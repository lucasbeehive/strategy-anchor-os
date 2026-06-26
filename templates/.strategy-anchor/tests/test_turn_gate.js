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
const ledgerPath = path.join(sa, 'state', 'CONTEXT_LEDGER.md');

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

// backup do ledger (o caso positivo escreve um Turn Receipt; restauramos no fim)
const ledgerBak = fs.existsSync(ledgerPath) ? fs.readFileSync(ledgerPath, 'utf8') : null;

// --- NEGATIVO 1: turno estratégico SEM receipt e SEM canônico tocado -> exit 2 ---
const future = Date.now() + 60 * 60 * 1000; // +1h (prompt no futuro)
writeTurn({
  turn_id: 'T-neg-aaaa', timestamp: new Date(future).toISOString(), timestamp_ms: future,
  prompt_hash: 'test', prompt_summary: 'decisao estrategica de teste',
  strategic_likely: true, reason: 'teste negativo', requires_update: true,
  recovery_attempts: 0, status: 'pending',
});
check('negativo: Stop sai exit 2 (sem receipt, nenhum canônico atualizado)', runStop() === 2);

// --- NEGATIVO 2: mtime SOZINHO não basta (toca canônico, mas NÃO escreve receipt) ---
const past = Date.now() - 60 * 60 * 1000; // -1h (prompt no passado)
writeTurn({
  turn_id: 'T-neg-bbbb', timestamp: new Date(past).toISOString(), timestamp_ms: past,
  prompt_hash: 'test', prompt_summary: 'decisao estrategica de teste',
  strategic_likely: true, reason: 'teste mtime', requires_update: true,
  recovery_attempts: 0, status: 'pending',
});
setMtime(canonForTouch, Date.now()); // toca NEXT_ACTIONS depois do prompt, sem receipt
check('negativo: mtime sozinho NÃO basta (sem receipt -> Stop exit 2)', runStop() === 2);

// --- POSITIVO: turno estratégico COM Turn Receipt do turn_id -> exit 0 ---
const tid = 'T-pos-cccc';
writeTurn({
  turn_id: tid, timestamp: new Date(past).toISOString(), timestamp_ms: past,
  prompt_hash: 'test', prompt_summary: 'decisao estrategica de teste',
  strategic_likely: true, reason: 'teste positivo', requires_update: true,
  recovery_attempts: 0, status: 'pending',
});
// escreve o Turn Receipt citando o turn_id no CONTEXT_LEDGER (prova de registro)
let lc = fs.readFileSync(ledgerPath, 'utf8');
if (!lc.endsWith('\n')) lc += '\n';
fs.writeFileSync(ledgerPath,
  lc + '\n## Turn Receipt — ' + tid + '\n- Timestamp: ' + new Date().toISOString() +
  '\n- Classification: decision\n- Files updated: NEXT_ACTIONS.md\n');
check('positivo: Stop sai exit 0 (Turn Receipt do turn_id presente)', runStop() === 0);

// limpeza: restaura ledger e remove current_turn.json de teste
if (ledgerBak != null) fs.writeFileSync(ledgerPath, ledgerBak);
try { fs.unlinkSync(ctPath); } catch (e) {}

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
