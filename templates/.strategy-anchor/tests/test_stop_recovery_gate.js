#!/usr/bin/env node
'use strict';
/**
 * test_stop_recovery_gate.js — Long Context Torture Suite (2/6).
 *
 * Valida o coração da iteração: stop_hook_active NÃO é bypass total e o gate
 * falha fechado sem fingir sucesso e sem loop infinito.
 *
 * Cenários:
 *   A) current_turn requires_update=true, SEM receipt, rodar stop.js com {}
 *      -> exit 2 (primeira recuperação).
 *   B) MESMO turno, SEM receipt, rodar stop.js com {"stop_hook_active":true}
 *      -> NÃO pode sair exit 0 silencioso: precisa exit 2 OU continue:false.
 *   C) Recovery esgotado (várias chamadas com stop_hook_active): o gate para
 *      com {"continue": false} (parada explícita) e grava BREACH em AUDIT_LOG.md,
 *      deixando o anchor-doctor FAIL-CLOSED. NUNCA exit 0 silencioso.
 *
 * Uso: node .strategy-anchor/tests/test_stop_recovery_gate.js --root <install-valida>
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
const nochangeJs = path.join(sa, 'hooks', 'nochange.js');
const ctPath = path.join(sa, 'runtime', 'current_turn.json');
const auditPath = path.join(sa, 'audits', 'AUDIT_LOG.md');
const lib = require(path.join(sa, 'hooks', '_lib.js'));

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

// Roda o Stop hook; retorna { exit, stdout }.
function runStop(inputObj) {
  try {
    const stdout = execFileSync(process.execPath, [stopJs], {
      input: JSON.stringify(inputObj || {}),
      env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { exit: 0, stdout: stdout || '' };
  } catch (e) {
    return { exit: e.status == null ? -1 : e.status, stdout: (e.stdout || '') };
  }
}

// Roda o hook nochange.js; retorna { exit, stderr }.
function runNochange() {
  try {
    execFileSync(process.execPath, [nochangeJs], {
      env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
      encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { exit: 0, stderr: '' };
  } catch (e) {
    return { exit: e.status == null ? -1 : e.status, stderr: (e.stderr || '') };
  }
}

function writeTurn(extra) {
  fs.mkdirSync(path.dirname(ctPath), { recursive: true });
  const past = Date.now() - 60 * 60 * 1000;
  const obj = Object.assign({
    turn_id: 'T-recov-' + Date.now().toString(36),
    timestamp: new Date(past).toISOString(),
    timestamp_ms: past,
    prompt_hash: 'test',
    prompt_summary: 'decisao estrategica sem receipt',
    suggestion: 'likely_decision',
    strategic_likely: true,
    requires_update: true,
    recovery_attempts: 0,
    status: 'pending',
  }, extra || {});
  fs.writeFileSync(ctPath, JSON.stringify(obj, null, 2) + '\n');
  return obj;
}

// Considera "parada não-silenciosa" = exit 2 OU stdout com continue:false.
function notSilentStop(r) {
  if (r.exit === 2) return true;
  if (r.exit === 0 && /"continue"\s*:\s*false/.test(r.stdout)) return true;
  return false;
}

console.log('Stop Recovery Gate — teste (root: ' + root + ')');

const auditBak = fs.existsSync(auditPath) ? fs.readFileSync(auditPath, 'utf8') : null;

// --- Cenário A: primeira chamada, sem receipt -> exit 2 ---
const turnA = writeTurn();
const rA = runStop({});
check('A) sem receipt + {} -> Stop exit 2', rA.exit === 2);

// --- Cenário B: stop_hook_active=true, ainda sem receipt -> NÃO silencioso ---
// (usa o MESMO turno persistido; recovery_attempts foi para 1 no cenário A)
const rB = runStop({ stop_hook_active: true });
check('B) stop_hook_active=true sem receipt -> NÃO sai exit 0 silencioso', notSilentStop(rB));

// --- Cenário C: esgotar o recovery -> continue:false + BREACH no AUDIT_LOG ---
writeTurn({ turn_id: 'T-exhaust-aaaa', recovery_attempts: lib.MAX_RECOVERY });
const rC = runStop({ stop_hook_active: true });
check('C) recovery esgotado -> continue:false (parada explícita, não exit 0 silencioso)',
  rC.exit === 0 && /"continue"\s*:\s*false/.test(rC.stdout));

const auditNow = fs.existsSync(auditPath) ? fs.readFileSync(auditPath, 'utf8') : '';
check('C) BREACH registrado em AUDIT_LOG.md para o turn_id', /BREACH\s+turno\s+T-exhaust-aaaa/.test(auditNow));

// --- Cenário D: com BREACH não resolvido, o anchor-doctor fica FAIL-CLOSED ---
const doctor = lib.runDoctor(root);
check('D) anchor-doctor FAIL-CLOSED enquanto o BREACH não tem receipt', doctor.exit === 2);

// --- Cenário E: escrever o Turn Receipt resolve o BREACH (doctor volta a passar) ---
const ledgerPath = path.join(sa, 'state', 'CONTEXT_LEDGER.md');
const ledgerBak = fs.readFileSync(ledgerPath, 'utf8');
let lc = ledgerBak.endsWith('\n') ? ledgerBak : ledgerBak + '\n';
fs.writeFileSync(ledgerPath, lc + '\n## Turn Receipt — T-exhaust-aaaa\n- Files updated: STATE.md\n');
const doctor2 = lib.runDoctor(root);
check('E) escrever o Turn Receipt do turn_id resolve o BREACH (doctor exit != 2)', doctor2.exit !== 2);
// mantém o receipt de E no ledger (resolve o BREACH de C) para não confundir F/G.

// --- Cenário F: NÃO dá para escapar mandando outro prompt ---
// Turno estratégico PENDENTE (sem receipt) + chega um novo UserPromptSubmit:
// recordTurn deve FLUSHAR o turno anterior como BREACH antes de abrir o novo.
writeTurn({ turn_id: 'T-flush-bbbb', recovery_attempts: 1, status: 'pending' });
lib.recordTurn(root, 'vamos fechar a decisão de cobrar por assento mensal');
const auditAfterFlush = fs.readFileSync(auditPath, 'utf8');
check('F) trocar de prompt com turno estratégico pendente grava BREACH do turno antigo',
  /BREACH\s+turno\s+T-flush-bbbb/.test(auditAfterFlush));
check('F) doctor fica FAIL-CLOSED por causa do BREACH flushado', lib.runDoctor(root).exit === 2);

// --- Cenário G: nochange NÃO limpa um BREACH estratégico ---
// Uma linha "Turn Receipt (nochange) TURN_ID=<id>" não pode resolver o BREACH de
// um turno que foi estratégico (senão /anchor-nochange seria bypass do fail-closed).
let ac2 = fs.readFileSync(auditPath, 'utf8');
if (!ac2.endsWith('\n')) ac2 += '\n';
fs.writeFileSync(auditPath,
  ac2 + '| 2026-06-25 | turn-gate | Turn Receipt (nochange) TURN_ID=T-flush-bbbb | exploratório | - |\n');
check('G) linha nochange com TURN_ID NÃO resolve o BREACH (doctor ainda exit 2)',
  lib.runDoctor(root).exit === 2);
// já um Turn Receipt real (heading) resolve:
let lc2 = fs.readFileSync(ledgerPath, 'utf8');
if (!lc2.endsWith('\n')) lc2 += '\n';
fs.writeFileSync(ledgerPath, lc2 + '\n## Turn Receipt — T-flush-bbbb\n- Files updated: DECISION_LOG.md\n');
check('G) Turn Receipt real (heading) resolve o BREACH flushado (doctor exit != 2)',
  lib.runDoctor(root).exit !== 2);

// --- Cenário H: se o BREACH do flush NÃO persiste, a dívida NÃO é apagada ---
// recordTurn faz flush do turno estratégico pendente gravando um BREACH. Se essa
// gravação falha (aqui simulada trocando AUDIT_LOG.md por um DIRETÓRIO, que faz
// readFileSync/appendFileSync lançarem), recordTurn deve PRESERVAR o current_turn
// anterior (não abrir um turno novo por cima) — senão "mandar outro prompt" com o
// disco de auditoria quebrado apagaria a dívida silenciosamente (fail-open).
const auditPreH = fs.readFileSync(auditPath, 'utf8');
writeTurn({ turn_id: 'T-durab-cccc', recovery_attempts: 1, status: 'pending' });
fs.unlinkSync(auditPath);
fs.mkdirSync(auditPath); // agora qualquer escrita/leitura do "arquivo" falha
const retH = lib.recordTurn(root, 'fechar a decisão de cobrar por uso');
const ctAfterH = lib.readCurrentTurn(root);
// restaura o AUDIT_LOG (remove o diretório de sabotagem) ANTES dos asserts de doctor
fs.rmdirSync(auditPath);
fs.writeFileSync(auditPath, auditPreH);
check('H) BREACH do flush falhou -> recordTurn devolve o turno antigo (não cria novo)',
  retH && retH.turn_id === 'T-durab-cccc');
check('H) current_turn.json preservado no turno pendente (dívida não apagada)',
  ctAfterH && ctAfterH.turn_id === 'T-durab-cccc' && ctAfterH.requires_update === true);

// --- Cenário I: nochange NÃO rebaixa um turno estratégico (não é bypass) ---
// Depois de um bloqueio, rodar `node nochange.js` não pode marcar o turno
// estratégico como exploratório e escapar do gate. Deve recusar (exit != 0) e
// manter requires_update=true/status pendente.
writeTurn({ turn_id: 'T-nc-dddd', recovery_attempts: 1, status: 'pending' });
const ncI = runNochange();
const ctAfterI = lib.readCurrentTurn(root);
check('I) nochange recusa turno estratégico (exit != 0)', ncI.exit !== 0);
check('I) nochange NÃO rebaixou o turno (requires_update ainda true, status != nochange)',
  ctAfterI && ctAfterI.requires_update === true && ctAfterI.status !== 'nochange');
// um turno exploratório (requires_update=false) ainda pode usar nochange:
writeTurn({ turn_id: 'T-nc-eeee', requires_update: false, strategic_likely: false, status: 'pending' });
const ncIb = runNochange();
const ctAfterIb = lib.readCurrentTurn(root);
check('I) nochange ainda funciona para turno exploratório (exit 0, status=nochange)',
  ncIb.exit === 0 && ctAfterIb && ctAfterIb.status === 'nochange');

// --- Cenário J: current_turn.json corrompido -> Stop fail-closed ---
// Um JSON ilegível no disco NÃO pode ser tratado como "sem turno => OK".
fs.writeFileSync(ctPath, '{ corrompido, não é json válido ');
const rJ = runStop({});
check('J) current_turn.json corrompido -> Stop exit 2 (fail-closed)', rJ.exit === 2);

// --- Cenário K: corromper o JSON e mandar OUTRO prompt NÃO apaga a dívida ---
// recordTurn não pode sobrescrever um current_turn ilegível: preserva o arquivo
// para o Stop falhar fechado, em vez de abrir um turno novo "limpo" por cima.
fs.writeFileSync(ctPath, '{ truncado ');
const retK = lib.recordTurn(root, 'só uma perguntinha exploratória rápida');
const rawK = fs.readFileSync(ctPath, 'utf8');
check('K) recordTurn sobre current_turn corrompido devolve null (não cria turno novo)', retK === null);
check('K) current_turn corrompido foi PRESERVADO (não sobrescrito por prompt novo)', rawK === '{ truncado ');
check('K) Stop continua fail-closed após o prompt novo (exit 2)', runStop({}).exit === 2);

// --- Cenário L: nochange sobre estado corrompido -> recusa (não vira bypass) ---
fs.writeFileSync(ctPath, '{ ilegível ');
const ncL = runNochange();
check('L) nochange recusa estado corrompido (exit != 0)', ncL.exit !== 0);
check('L) nochange NÃO sobrescreveu o current_turn corrompido', fs.readFileSync(ctPath, 'utf8') === '{ ilegível ');

// --- Cenário M: turno bem-formado mas SEM turn_id é falha de integridade ---
// Um JSON válido { requires_update:true } sem turn_id não pode escapar do gate.
fs.writeFileSync(ctPath, JSON.stringify({ requires_update: true, status: 'pending' }) + '\n');
check('M) current_turn sem turn_id (requires_update:true) -> Stop exit 2', runStop({}).exit === 2);
check('M) nochange recusa current_turn sem turn_id (exit != 0)', runNochange().exit !== 0);

// --- Cenário N: arquivo EXISTE mas é ilegível (erro != ENOENT) -> fail-closed ---
// readFileSync de um diretório lança EISDIR (não ENOENT): "existe porém ilegível"
// não pode virar "sem turno => OK".
try { fs.unlinkSync(ctPath); } catch (e) {}
fs.mkdirSync(ctPath); // ctPath agora é um diretório
const rN = runStop({});
fs.rmdirSync(ctPath); // restaura para os asserts seguintes / limpeza
check('N) current_turn.json ilegível (não-ENOENT) -> Stop exit 2 (não é tratado como ausência)',
  rN.exit === 2);

// limpeza: restaura AUDIT_LOG, CONTEXT_LEDGER e remove current_turn de teste
if (auditBak != null) fs.writeFileSync(auditPath, auditBak);
fs.writeFileSync(ledgerPath, ledgerBak);
try { fs.unlinkSync(ctPath); } catch (e) {}

console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
