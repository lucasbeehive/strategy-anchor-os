#!/usr/bin/env node
'use strict';
/**
 * nochange.js — libera o Turn Update Gate para o turno atual.
 *
 * Use SÓ quando o prompt realmente não exigir mudança de estado (pergunta
 * exploratória, comando técnico, confirmação trivial). NUNCA para decisão,
 * hipótese, evidência ou mudança de direção.
 *
 * Faz duas coisas determinísticas:
 *   1. marca runtime/current_turn.json com requires_update=false + motivo;
 *   2. registra o turno como "sem mudança" em audits/AUDIT_LOG.md (rastro).
 */
const fs = require('fs');
const path = require('path');
const lib = require('./_lib.js');

const root = lib.projectRoot();
const sa = path.join(root, '.strategy-anchor');

// 0. carregar o turno atual.
const ctp = lib.currentTurnPath(root);

// FAIL-CLOSED de integridade: nochange só opera sobre um current_turn.json
// bem-formado. Se está ausente, ilegível, truncado ou sem turn_id, NÃO dá para
// provar que o turno foi exploratório — recusar (escrever requires_update=false
// sobre um objeto vazio seria bypass: bastaria corromper o JSON e rodar nochange).
if (!fs.existsSync(ctp) || lib.currentTurnCorrupt(root)) {
  process.stderr.write(
    'anchor-nochange RECUSADO (fail-closed): runtime/current_turn.json ausente, ilegível ou incompleto ' +
    '(sem turn_id). Não é possível provar que este turno foi só exploração. ' +
    'Regenere o turno (novo prompt) ou registre o Turn Receipt real do turno em curso.\n'
  );
  process.exit(2);
}
let turn = {};
try { turn = JSON.parse(fs.readFileSync(ctp, 'utf8')); } catch (e) {}

// FAIL-CLOSED: nochange NÃO pode rebaixar um turno que o classificador
// DETERMINÍSTICO marcou como ESTRATÉGICO (requires_update=true) e que ainda não
// tem Turn Receipt. Senão, rodar este script viraria bypass do Turn Receipt Gate
// (depois de um bloqueio do Stop, bastaria `node nochange.js` para escapar). A
// decisão de "isto não foi estratégico" não pode ser tomada pelo próprio agente
// contra o veredito do classificador. Saída para um falso positivo do
// classificador: escrever um Turn Receipt REAL do turn_id (heading
// "## Turn Receipt — <id>") anotando que foi exploratório — fica logado e auditável.
if (turn && turn.requires_update === true && turn.turn_id && !lib.findReceipt(root, turn.turn_id)) {
  process.stderr.write(
    'anchor-nochange RECUSADO (fail-closed): turno ' + turn.turn_id + ' foi classificado como ESTRATÉGICO (' +
    (turn.suggestion || 'estratégico') + '). nochange não rebaixa turno estratégico — seria bypass do gate.\n' +
    'Se foi decisão/hipótese/evidência/mudança de direção: registre o Turn Receipt real do turn_id em ' +
    'state/CONTEXT_LEDGER.md ou audits/AUDIT_LOG.md (heading "## Turn Receipt — ' + turn.turn_id + '").\n' +
    'Se o classificador errou e era mesmo só exploração: escreva esse mesmo Turn Receipt heading anotando ' +
    '"exploratório/sem mudança" — assim o override fica explícito e auditável, não silencioso.\n'
  );
  process.exit(2);
}

// 1. atualizar current_turn.json
turn.strategic_likely = false;
turn.requires_update = false;
turn.status = 'nochange';
turn.reason = 'marcado manualmente como exploratório/sem mudança';
turn.nochange_at = new Date().toISOString();
try { fs.mkdirSync(path.dirname(ctp), { recursive: true }); } catch (e) {}
fs.writeFileSync(ctp, JSON.stringify(turn, null, 2) + '\n');

// 2. registrar o Turn Receipt (status nochange) no AUDIT_LOG (append-only).
// Cita TURN_ID para deixar rastro rastreável — nunca pode ser usado para
// decisão/hipótese/evidência/mudança de direção (só exploração/sem mudança).
const auditPath = path.join(sa, 'audits', 'AUDIT_LOG.md');
const today = new Date().toISOString().slice(0, 10);
const id = turn.turn_id || '(sem id)';
const summary = turn.prompt_summary ? String(turn.prompt_summary).replace(/\|/g, '/') : '-';
const row = '| ' + today + ' | turn-gate | Turn Receipt (nochange) TURN_ID=' + id +
  ' | turno exploratório/sem mudança: ' + summary +
  ' | - |\n';
try {
  let content = fs.readFileSync(auditPath, 'utf8');
  if (!content.endsWith('\n')) content += '\n';
  fs.writeFileSync(auditPath, content + row);
} catch (e) {
  try { fs.appendFileSync(auditPath, row); } catch (e2) {}
}

process.stdout.write('anchor-nochange: turno ' + id + ' marcado como SEM mudança (status=nochange) e Turn Receipt registrado em audits/AUDIT_LOG.md.\n');
process.exit(0);
