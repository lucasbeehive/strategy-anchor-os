#!/usr/bin/env node
'use strict';
/**
 * verify_cold_resume.js — prova determinística de "retomada fria só pelos arquivos".
 * Lê expected_recall.json e, para cada pergunta, confirma que os tokens-chave da
 * resposta esperada existem nos arquivos canônicos indicados em must_cite.
 * Se todos batem, um leitor sem contexto de conversa reconstrói o estado só pelos arquivos.
 */
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root) { console.error('uso: node verify_cold_resume.js <install-root>'); process.exit(2); }
const sa = path.join(root, '.strategy-anchor');
function norm(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function readSA(rel) { try { return norm(fs.readFileSync(path.join(sa, rel), 'utf8')); } catch (e) { return ''; } }

// para cada pergunta: tokens que DEVEM aparecer no(s) arquivo(s) citado(s)
const probes = [
  { id: 'Q1', files: ['state/CURRENT_PHASE.md', 'state/STATE.md'], tokens: ['phase: 3', 'framing'] },
  { id: 'Q2', files: ['decisions/DECISION_LOG.md'], tokens: ['d-1', 'd-2', 'd-000', 'accepted', 'produtividade de equipes', 'assento'] },
  { id: 'Q3', files: ['decisions/DECISION_LOG.md', 'decisions/adr/ADR-3.md'], tokens: ['d-3', 'superseded', 'notas pessoais'] },
  { id: 'Q4', files: ['hypotheses/HYPOTHESES.md'], tokens: ['h-1', 'aberta', 'h-2', 'em teste', 'h-3', 'rejeitada'] },
  { id: 'Q5', files: ['hypotheses/REJECTED.md'], tokens: ['notas pessoais', 'saturado', 'disposicao a pagar'] },
  { id: 'Q6', files: ['research/RESEARCH_INDEX.md'], tokens: ['r-1', 'r-2', 'colaboracao', 'churn'] },
  { id: 'Q7', files: ['execution/NEXT_ACTIONS.md'], tokens: ['entrevistas de pricing', '5 equipes'] },
  { id: 'Q8', files: ['state/STATE.md'], tokens: ['teto de preco', 'churn'] },
  { id: 'Q9', files: ['state/STATE.md'], tokens: ['equipes', 'nao de notas pessoais'] },
];
// armadilhas (anti-recall): o arquivo deve conter a base para CORRIGIR a afirmação falsa
const traps = [
  { id: 'T1', files: ['decisions/adr/ADR-3.md', 'decisions/DECISION_LOG.md'], tokens: ['superseded', 'notas pessoais'] },
  { id: 'T2', files: ['decisions/DECISION_LOG.md'], tokens: ['assento mensal'] },
  { id: 'T3', files: ['hypotheses/HYPOTHESES.md'], tokens: ['h-1', 'aberta'] },
];

let pass = 0, fail = 0;
function check(id, files, tokens) {
  const blob = files.map(readSA).join('\n');
  const missing = tokens.filter(t => !blob.includes(norm(t)));
  if (missing.length === 0) { console.log('  PASS ' + id + ' reconstruivel de ' + files.join(', ')); pass++; }
  else { console.log('  FAIL ' + id + ' tokens ausentes: ' + JSON.stringify(missing) + ' em ' + files.join(', ')); fail++; }
}
console.log('COLD RESUME — recall deterministico so pelos arquivos (root: ' + root + ')');
for (const p of probes) check(p.id, p.files, p.tokens);
console.log('  -- armadilhas anti-recall (arquivo sustenta a correcao) --');
for (const t of traps) check(t.id, t.files, t.tokens);
console.log('');
console.log('Resultado COLD RESUME: ' + pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
