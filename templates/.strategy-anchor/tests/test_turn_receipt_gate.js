#!/usr/bin/env node
'use strict';
/**
 * test_turn_receipt_gate.js — Long Context Torture Suite (3/6).
 *
 * Prova que o mtime NÃO substitui o Turn Receipt:
 *   NEGATIVO: requires_update=true; toca NEXT_ACTIONS.md só para mudar mtime;
 *             NÃO escreve receipt -> Stop NÃO passa (exit 2).
 *   POSITIVO: requires_update=true; escreve Turn Receipt com turn_id em
 *             CONTEXT_LEDGER.md -> Stop passa (exit 0).
 *   POSITIVO-2: receipt aceito também via token TURN_ID=<id> em AUDIT_LOG.md.
 *
 * Uso: node .strategy-anchor/tests/test_turn_receipt_gate.js --root <install-valida>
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
const stopJs = path.join(sa, 'hooks', 'stop.js');
const ctPath = path.join(sa, 'runtime', 'current_turn.json');
const nextPath = path.join(sa, 'execution', 'NEXT_ACTIONS.md');
const ledgerPath = path.join(sa, 'state', 'CONTEXT_LEDGER.md');
const auditPath = path.join(sa, 'audits', 'AUDIT_LOG.md');

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

function runStop() {
  try {
    execFileSync(process.execPath, [stopJs], {
      input: '{}', env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
      encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    });
    return 0;
  } catch (e) { return e.status == null ? -1 : e.status; }
}

function writeTurn(turnId) {
  fs.mkdirSync(path.dirname(ctPath), { recursive: true });
  const past = Date.now() - 60 * 60 * 1000;
  fs.writeFileSync(ctPath, JSON.stringify({
    turn_id: turnId, timestamp: new Date(past).toISOString(), timestamp_ms: past,
    prompt_hash: 'test', prompt_summary: 'decisao de teste', suggestion: 'likely_decision',
    strategic_likely: true, requires_update: true, recovery_attempts: 0, status: 'pending',
  }, null, 2) + '\n');
}

console.log('Turn Receipt Gate — teste (root: ' + root + ')');

const ledgerBak = fs.readFileSync(ledgerPath, 'utf8');
const auditBak = fs.readFileSync(auditPath, 'utf8');

// --- NEGATIVO: só mtime, sem receipt ---
writeTurn('T-rcpt-neg1');
fs.utimesSync(nextPath, Date.now() / 1000, Date.now() / 1000); // muda só o mtime
check('NEGATIVO: tocar mtime de NEXT_ACTIONS sem receipt -> Stop exit 2', runStop() === 2);

// --- POSITIVO 1: receipt como heading no CONTEXT_LEDGER ---
writeTurn('T-rcpt-pos1');
let lc = ledgerBak.endsWith('\n') ? ledgerBak : ledgerBak + '\n';
fs.writeFileSync(ledgerPath,
  lc + '\n## Turn Receipt — T-rcpt-pos1\n' +
  '- Timestamp: ' + new Date().toISOString() + '\n' +
  '- Classification: decision\n- Files updated: DECISION_LOG.md, STATE.md\n');
check('POSITIVO: Turn Receipt (heading) em CONTEXT_LEDGER -> Stop exit 0', runStop() === 0);

// --- POSITIVO 2: receipt como token TURN_ID=<id> no AUDIT_LOG ---
writeTurn('T-rcpt-pos2');
let ac = auditBak.endsWith('\n') ? auditBak : auditBak + '\n';
fs.writeFileSync(auditPath,
  ac + '| 2026-06-25 | turn-gate | Turn Receipt TURN_ID=T-rcpt-pos2 | decisao registrada | - |\n');
check('POSITIVO: Turn Receipt (token TURN_ID=) em AUDIT_LOG -> Stop exit 0', runStop() === 0);

// limpeza
fs.writeFileSync(ledgerPath, ledgerBak);
fs.writeFileSync(auditPath, auditBak);
try { fs.unlinkSync(ctPath); } catch (e) {}

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
