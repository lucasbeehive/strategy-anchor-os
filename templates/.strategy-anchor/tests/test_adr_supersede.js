#!/usr/bin/env node
'use strict';
/**
 * test_adr_supersede.js — fluxo de substituição de decisão (ADR superseded).
 *
 * Valida as invariantes 6, 7, 10 e 12 do anchor-doctor no cenário "mudei de
 * ideia": a decisão antiga vira superseded e a nova entra accepted com ADR.
 *   A) POSITIVO: D-101 superseded -> "Substituída por D-102"; D-102 accepted
 *      com ADR-102 (Status accepted, Decisão D-102) => doctor NÃO falha.
 *   B) superseded SEM nomear a sucessora => FAIL.
 *   C) superseded nomeando sucessora que NÃO existe no log => FAIL.
 *   D) accepted apontando para ADR com Status "superseded" => FAIL.
 *   E) accepted apontando para ADR que pertence a OUTRA decisão => FAIL.
 *   F) accepted sem ADR na tabela => FAIL.
 *   G) hipótese (H-<n>) listada como decisão => FAIL.
 *
 * Uso: node .strategy-anchor/tests/test_adr_supersede.js --root <install-valida>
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
const dlogPath = path.join(sa, 'decisions', 'DECISION_LOG.md');
const adrDir = path.join(sa, 'decisions', 'adr');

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
    return { exit: 0, fails: JSON.parse(out).fails || [] };
  } catch (e) {
    let fails = [];
    try { fails = JSON.parse(e.stdout || '').fails || []; } catch (e2) {}
    return { exit: e.status == null ? -1 : e.status, fails };
  }
}
function failsMatching(d, re) { return d.fails.filter(f => re.test(f)); }

function writeAdr(id, status, decision) {
  fs.writeFileSync(path.join(adrDir, id + '.md'), [
    '# ' + id + ' — decisão de teste',
    '',
    '- **Status:** ' + status,
    '- **Data:** 2026-07-01',
    '- **Decisão:** ' + decision,
    '',
    '## Contexto',
    'Fixture de teste do fluxo supersede.',
    '',
  ].join('\n'));
}

function setLog(extraRows) {
  let out = dlogBak;
  if (!out.endsWith('\n')) out += '\n';
  fs.writeFileSync(dlogPath, out + extraRows.join('\n') + '\n');
}

console.log('ADR supersede — teste (root: ' + root + ')');

const dlogBak = fs.readFileSync(dlogPath, 'utf8');
const adrCreated = [];
function adr(id, status, decision) { writeAdr(id, status, decision); adrCreated.push(id); }

// --- A: cadeia de supersede correta NÃO falha ---
adr('ADR-101', 'superseded', 'D-101');
adr('ADR-102', 'accepted', 'D-102');
setLog([
  '| D-101 | 2026-07-01 | direção antiga (teste) | superseded | ADR-101 | Substituída por D-102 |',
  '| D-102 | 2026-07-01 | direção nova (teste) | accepted | ADR-102 | Substitui D-101 |',
]);
const dA = runDoctor();
check('A) supersede bem-formado (antiga->superseded, nova->accepted+ADR) não falha',
  dA.exit !== 2 && failsMatching(dA, /D-10[12]/).length === 0);

// --- B: superseded sem nomear sucessora ---
setLog(['| D-101 | 2026-07-01 | direção antiga (teste) | superseded | ADR-101 | - |']);
const dB = runDoctor();
check('B) superseded sem sucessora nomeada => FAIL',
  dB.exit === 2 && failsMatching(dB, /D-101.*sucessora/).length > 0);

// --- C: sucessora que não existe no log ---
setLog(['| D-101 | 2026-07-01 | direção antiga (teste) | superseded | ADR-101 | Substituída por D-999 |']);
const dC = runDoctor();
check('C) sucessora inexistente no DECISION_LOG => FAIL',
  dC.exit === 2 && failsMatching(dC, /D-999.*n[aã]o consta/).length > 0);

// --- D: accepted apontando para ADR já superseded ---
setLog(['| D-103 | 2026-07-01 | aponta pra ADR velho (teste) | accepted | ADR-101 | - |']);
adr('ADR-101', 'superseded', 'D-103'); // mesmo dono, mas Status errado
const dD = runDoctor();
check('D) accepted -> ADR com Status "superseded" => FAIL',
  dD.exit === 2 && failsMatching(dD, /D-103.*ADR-101.*Status/).length > 0);

// --- E: accepted apontando para ADR de OUTRA decisão ---
adr('ADR-102', 'accepted', 'D-102');
setLog([
  '| D-102 | 2026-07-01 | dona do ADR (teste) | accepted | ADR-102 | - |',
  '| D-104 | 2026-07-01 | rouba ADR alheio (teste) | accepted | ADR-102 | - |',
]);
const dE = runDoctor();
check('E) accepted -> ADR que pertence a outra decisão => FAIL',
  dE.exit === 2 && failsMatching(dE, /D-104.*pertence a D-102/).length > 0);

// --- F: accepted sem ADR ---
setLog(['| D-105 | 2026-07-01 | sem adr (teste) | accepted | - | - |']);
const dF = runDoctor();
check('F) accepted sem ADR na tabela => FAIL',
  dF.exit === 2 && failsMatching(dF, /D-105.*ADR/).length > 0);

// --- G: hipótese listada como decisão ---
setLog(['| H-042 | 2026-07-01 | hipotese infiltrada (teste) | accepted | - | - |']);
const dG = runDoctor();
check('G) H-<n> no DECISION_LOG => FAIL (hipótese não é decisão)',
  dG.exit === 2 && failsMatching(dG, /H-042/).length > 0);

// limpeza
fs.writeFileSync(dlogPath, dlogBak);
for (const id of new Set(adrCreated)) {
  try { fs.unlinkSync(path.join(adrDir, id + '.md')); } catch (e) {}
}

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
