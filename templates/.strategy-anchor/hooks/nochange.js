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

// 1. atualizar current_turn.json
const ctp = lib.currentTurnPath(root);
let turn = {};
try { turn = JSON.parse(fs.readFileSync(ctp, 'utf8')); } catch (e) {}
turn.strategic_likely = false;
turn.requires_update = false;
turn.reason = 'marcado manualmente como exploratório/sem mudança';
turn.nochange_at = new Date().toISOString();
try { fs.mkdirSync(path.dirname(ctp), { recursive: true }); } catch (e) {}
fs.writeFileSync(ctp, JSON.stringify(turn, null, 2) + '\n');

// 2. registrar no AUDIT_LOG (append-only)
const auditPath = path.join(sa, 'audits', 'AUDIT_LOG.md');
const today = new Date().toISOString().slice(0, 10);
const summary = turn.prompt_summary ? String(turn.prompt_summary).replace(/\|/g, '/') : '-';
const row = '| ' + today + ' | turn-gate | sem mudança | - | turno marcado como exploratório/sem mudança (/anchor-nochange): ' + summary + ' |\n';
try {
  let content = fs.readFileSync(auditPath, 'utf8');
  if (!content.endsWith('\n')) content += '\n';
  fs.writeFileSync(auditPath, content + row);
} catch (e) {
  try { fs.appendFileSync(auditPath, row); } catch (e2) {}
}

process.stdout.write('anchor-nochange: turno marcado como SEM mudança (requires_update=false) e registrado em audits/AUDIT_LOG.md.\n');
process.exit(0);
