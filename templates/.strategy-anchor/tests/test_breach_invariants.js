#!/usr/bin/env node
'use strict';
/**
 * test_breach_invariants.js — invariantes do BREACH (validate.js §13b + _lib.appendBreach).
 *
 * Isola o caminho mais crítico do fail-closed, que antes só era coberto
 * indiretamente pelo test_stop_recovery_gate.js:
 *   A) appendBreach é idempotente: 2 chamadas para o mesmo turn_id => 1 linha.
 *   B) BREACH sem receipt => anchor-doctor FAIL-CLOSED (exit 2) citando o id.
 *   C) A própria linha de BREACH NUNCA vale como receipt (findReceipt === null).
 *   D) Receipt via token inline TURN_ID=<id> em CONTEXT_LEDGER resolve o BREACH.
 *   E) Linha com TURN_ID=<id> que também contém "BREACH" NÃO vale como receipt
 *      (o texto do próprio BREACH não pode se auto-resolver).
 *
 * Uso: node .strategy-anchor/tests/test_breach_invariants.js --root <install-valida>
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
const auditPath = path.join(sa, 'audits', 'AUDIT_LOG.md');
const ledgerPath = path.join(sa, 'state', 'CONTEXT_LEDGER.md');
const lib = require(path.join(sa, 'hooks', '_lib.js'));

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

function runDoctor() {
  try {
    const out = execFileSync(process.execPath,
      [path.join(sa, 'tests', 'validate.js'), '--root', root, '--json'],
      { encoding: 'utf8' });
    return { exit: 0, json: JSON.parse(out) };
  } catch (e) {
    let json = null;
    try { json = JSON.parse(e.stdout || ''); } catch (e2) {}
    return { exit: e.status == null ? -1 : e.status, json };
  }
}

console.log('BREACH invariants — teste (root: ' + root + ')');

const auditBak = fs.readFileSync(auditPath, 'utf8');
const ledgerBak = fs.readFileSync(ledgerPath, 'utf8');

// turn_id no formato que validate.js §13b detecta: T-[0-9a-z]+-[0-9a-f]+
const TID = 'T-brch0test-deadbeef';
const turn = {
  turn_id: TID,
  suggestion: 'likely_decision',
  prompt_summary: 'decisao de teste do breach',
};

// --- A: idempotência do appendBreach ---
const ok1 = lib.appendBreach(root, turn);
const ok2 = lib.appendBreach(root, turn);
const auditAfter = fs.readFileSync(auditPath, 'utf8');
const rows = (auditAfter.match(new RegExp('BREACH\\s+turno\\s+' + TID, 'g')) || []).length;
check('A) appendBreach retorna true (persistiu e confirmou)', ok1 === true && ok2 === true);
check('A) appendBreach é idempotente (1 linha, não 2)', rows === 1);

// --- B: BREACH sem receipt => doctor FAIL-CLOSED citando o turn_id ---
const dB = runDoctor();
const failsB = (dB.json && dB.json.fails || []).join('\n');
check('B) anchor-doctor exit 2 com BREACH sem receipt', dB.exit === 2);
check('B) o FAIL cita o turn_id do BREACH', failsB.indexOf(TID) !== -1);

// --- C: a linha de BREACH não vale como receipt ---
check('C) findReceipt NÃO aceita a própria linha de BREACH', lib.findReceipt(root, TID) === null);

// --- E (antes de D, com o BREACH ainda aberto): linha com TURN_ID mas contendo
//     "BREACH" não resolve ---
let ac = fs.readFileSync(auditPath, 'utf8');
if (!ac.endsWith('\n')) ac += '\n';
fs.writeFileSync(auditPath, ac + '| 2026-07-01 | nota | tentativa de fechar BREACH TURN_ID=' + TID + ' | - | - |\n');
check('E) linha TURN_ID=<id> contendo "BREACH" não vale como receipt (doctor ainda exit 2)',
  runDoctor().exit === 2);

// --- D: receipt via token inline no CONTEXT_LEDGER resolve o BREACH ---
let lc = ledgerBak.endsWith('\n') ? ledgerBak : ledgerBak + '\n';
fs.writeFileSync(ledgerPath, lc + '\n- ' + new Date().toISOString() +
  ' — decisão registrada em DECISION_LOG.md. Turn Receipt TURN_ID=' + TID + '\n');
const dD = runDoctor();
check('D) receipt via token inline em CONTEXT_LEDGER resolve o BREACH (doctor exit != 2)', dD.exit !== 2);
check('D) findReceipt encontra o receipt inline', (lib.findReceipt(root, TID) || {}).form === 'inline');

// limpeza
fs.writeFileSync(auditPath, auditBak);
fs.writeFileSync(ledgerPath, ledgerBak);

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
