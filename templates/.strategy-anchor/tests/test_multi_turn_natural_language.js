#!/usr/bin/env node
'use strict';
/**
 * test_multi_turn_natural_language.js — Long Context Torture Suite (6/6).
 *
 * Simula 20 turnos em linguagem natural (decisões, hipóteses, evidências,
 * mudança de direção, pergunta exploratória, nochange) operando como um agente
 * DISCIPLINADO faria sob AUTO CAPTURE MODE: a cada turno estratégico, atualiza os
 * arquivos canônicos certos E escreve um Turn Receipt citando o turn_id — sem
 * nenhum slash command. O Stop hook é rodado a cada turno e DEVE sair exit 0.
 *
 * Ao fim, valida as invariantes:
 *   - todo turno estratégico tem Turn Receipt (lib.findReceipt)
 *   - nenhuma hipótese virou decisão sem ADR (anchor-doctor seções 6/7)
 *   - a decisão substituída está superseded (com sucessora)
 *   - STATE.md e CURRENT_PHASE.md consistentes (anchor-doctor seção 9)
 *   - NEXT_ACTIONS.md com ação pendente (anchor-doctor seção 4)
 *   - anchor-doctor final exit 0
 *
 * O teste tira um snapshot da árvore .strategy-anchor/ e restaura ao final.
 *
 * Uso: node .strategy-anchor/tests/test_multi_turn_natural_language.js --root <install-valida>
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
const lib = require(path.join(sa, 'hooks', '_lib.js'));
const upsJs = path.join(sa, 'hooks', 'user_prompt_submit.js');
const stopJs = path.join(sa, 'hooks', 'stop.js');
const nochangeJs = path.join(sa, 'hooks', 'nochange.js');
const ctPath = path.join(sa, 'runtime', 'current_turn.json');

let pass = 0, failCount = 0;
function check(name, ok) {
  if (ok) { console.log('  PASS ' + name); pass++; }
  else { console.log('  FAIL ' + name); failCount++; }
}

// ---------- snapshot / restore da árvore .strategy-anchor ----------
function walk(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}
function snapshot() {
  const map = {};
  for (const f of walk(sa)) map[f] = fs.readFileSync(f);
  return map;
}
function restore(map) {
  for (const f of walk(sa)) if (!(f in map)) { try { fs.unlinkSync(f); } catch (e) {} }
  for (const f of Object.keys(map)) {
    try { fs.mkdirSync(path.dirname(f), { recursive: true }); } catch (e) {}
    fs.writeFileSync(f, map[f]);
  }
}

// ---------- helpers de arquivo ----------
function R(rel) { return fs.readFileSync(path.join(sa, rel), 'utf8'); }
function W(rel, txt) { fs.writeFileSync(path.join(sa, rel), txt); }
function patch(rel, fn) { W(rel, fn(R(rel))); }
function appendLn(rel, line) { let c = R(rel); if (!c.endsWith('\n')) c += '\n'; W(rel, c + line + '\n'); }

function writeReceipt(turnId, classification, files, extra) {
  let c = R('state/CONTEXT_LEDGER.md');
  if (!c.endsWith('\n')) c += '\n';
  const block = '\n## Turn Receipt — ' + turnId + '\n' +
    '- Timestamp: ' + new Date().toISOString() + '\n' +
    '- Classification: ' + classification + '\n' +
    '- Files updated: ' + files.join(', ') + '\n' +
    (extra ? '- ' + extra + '\n' : '');
  W('state/CONTEXT_LEDGER.md', c + block);
}

// ---------- runners de hook ----------
function runUps(prompt) {
  try {
    execFileSync(process.execPath, [upsJs], {
      input: JSON.stringify({ prompt: prompt, hook_event_name: 'UserPromptSubmit' }),
      env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
      encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (e) {}
  return JSON.parse(fs.readFileSync(ctPath, 'utf8'));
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
function runNochange() {
  try {
    execFileSync(process.execPath, [nochangeJs], {
      env: Object.assign({}, process.env, { CLAUDE_PROJECT_DIR: root }),
      encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (e) {}
}

const strategicTurnIds = [];

// Um turno estratégico: UserPromptSubmit -> trabalho do agente -> receipt -> Stop.
function strategicTurn(label, prompt, applyFn, classification, files) {
  const turn = runUps(prompt);
  applyFn(turn);
  writeReceipt(turn.turn_id, classification, files);
  const code = runStop();
  strategicTurnIds.push(turn.turn_id);
  check('turno [' + label + '] fecha com Stop exit 0 (receipt presente)', code === 0);
  return turn;
}

console.log('Multi-Turn Natural Language — 20 turnos (root: ' + root + ')');
const snap = snapshot();
let ok = true;
try {
  // T1 — contexto/decisão: DOC como produto principal
  strategicTurn('T1 decisao DOC', 'vamos fazer o DOC como produto principal, bate o martelo', (t) => {
    appendLn('decisions/DECISION_LOG.md', '| D-1 | 2026-06-25 | DOC como produto principal | accepted | ADR-1 | - |');
    W('decisions/adr/ADR-1.md', '# ADR-1 — DOC como produto principal\n\n- **Status:** accepted\n- **Data:** 2026-06-25\n- **Decisão:** D-1\n- **Substitui:** -\n- **Substituída por:** -\n\n## Contexto\nDecisão de partida.\n## Decisão\nDOC é o produto principal.\n## Consequências\nFoco em DOC.\n');
    patch('state/STATE.md', (s) => s.replace(/## Last Decision\r?\n[\s\S]*?(?=\r?\n## )/, '## Last Decision\n- D-1: DOC como produto principal (ADR-1).\n'));
    patch('state/STATE.md', (s) => s.replace(/## Problem \/ Mandate\r?\n[\s\S]*?(?=\r?\n## )/, '## Problem / Mandate\n- Definir e validar a estratégia de produto em torno do DOC.\n'));
  }, 'decision', ['DECISION_LOG.md', 'ADR-1.md', 'STATE.md']);

  // T2 — decisão: wellness como ângulo de marketing
  strategicTurn('T2 decisao wellness mkt', 'decidimos usar wellness como angulo de marketing, fecha assim', (t) => {
    appendLn('decisions/DECISION_LOG.md', '| D-2 | 2026-06-25 | Wellness como ângulo de marketing | accepted | ADR-2 | - |');
    W('decisions/adr/ADR-2.md', '# ADR-2 — Wellness como ângulo de marketing\n\n- **Status:** accepted\n- **Data:** 2026-06-25\n- **Decisão:** D-2\n- **Substitui:** -\n- **Substituída por:** -\n\n## Contexto\nPosicionamento.\n## Decisão\nUsar wellness como ângulo de marketing.\n## Consequências\nComunicação focada em wellness.\n');
  }, 'decision', ['DECISION_LOG.md', 'ADR-2.md']);

  // T3 — hipótese aberta
  strategicTurn('T3 hipotese', 'acho que o publico wellness tem menos risco de aquisicao, precisamos validar', (t) => {
    appendLn('hypotheses/HYPOTHESES.md', '### H-1\n- **Enunciado:** Público wellness tem menor custo de aquisição.\n- **Status:** aberta\n- **Evidência / origem:** intuição inicial.\n- **Data:** 2026-06-25\n- **Research:** -\n');
  }, 'hypothesis', ['HYPOTHESES.md']);

  // T4 — hipótese em teste
  strategicTurn('T4 hipotese2', 'minha hipotese e que DOC vira infraestrutura melhor que produto final, suspeito que sim', (t) => {
    appendLn('hypotheses/HYPOTHESES.md', '### H-2\n- **Enunciado:** DOC rende mais como infraestrutura do que como produto final.\n- **Status:** em teste\n- **Evidência / origem:** discussão estratégica.\n- **Data:** 2026-06-25\n- **Research:** -\n');
  }, 'hypothesis', ['HYPOTHESES.md']);

  // T5 — evidência (pesquisa)
  strategicTurn('T5 evidencia', 'a pesquisa mostrou que mercado de wellness cresce 2 digitos ao ano', (t) => {
    appendLn('research/RESEARCH_INDEX.md', '| 2026-06-25 | mercado wellness cresce 2 dígitos/ano | Perplexity | liga H-1 |');
  }, 'evidence', ['RESEARCH_INDEX.md']);

  // T6 — evidência liga H-2
  strategicTurn('T6 evidencia2', 'descobrimos que clientes pedem DOC como integracao, nao como app isolado', (t) => {
    appendLn('research/RESEARCH_INDEX.md', '| 2026-06-25 | clientes querem DOC como integração | call cliente | liga H-2 |');
  }, 'evidence', ['RESEARCH_INDEX.md']);

  // T7 — ação
  strategicTurn('T7 acao', 'proximo passo: montar um teste de mensagem wellness', (t) => {
    patch('execution/NEXT_ACTIONS.md', (s) => s.replace(/## Agora\r?\n/, '## Agora\n\n- [ ] **Montar teste de mensagem wellness.** Dono: você. Pronto quando: 1 criativo testado.\n'));
  }, 'action', ['NEXT_ACTIONS.md']);

  // T8 — pergunta exploratória PURA (sem receipt; Stop deve passar por requires_update=false)
  {
    const turn = runUps('quais opcoes de canal de aquisicao temos para wellness?');
    const code = runStop();
    check('turno [T8 exploratória] passa sem receipt (requires_update=false)',
      turn.requires_update === false && code === 0);
  }

  // T9 — hipótese rejeitada (vai para REJECTED.md)
  strategicTurn('T9 hipotese rejeitada', 'descobrimos que dropshipping nao serve, essa hipotese caiu', (t) => {
    appendLn('hypotheses/HYPOTHESES.md', '### H-3\n- **Enunciado:** Dropshipping é um bom canal inicial.\n- **Status:** rejeitada\n- **Evidência / origem:** margem inviável.\n- **Data:** 2026-06-25\n- **Research:** -\n');
    appendLn('hypotheses/REJECTED.md', '| H-3 | Dropshipping como canal inicial | hipótese | margem inviável e alto CAC | análise de unit economics | 2026-06-25 |');
  }, 'hypothesis-rejected', ['HYPOTHESES.md', 'REJECTED.md']);

  // T10 — mudança de direção: DOC vira infraestrutura, supersede D-1 -> D-3
  strategicTurn('T10 mudanca de direcao', 'mudei de ideia: a decisao de DOC como produto principal fica suspensa; isso substitui por DOC como infraestrutura e wellness como tese principal', (t) => {
    // supersede D-1
    patch('decisions/DECISION_LOG.md', (s) => s.replace(
      '| D-1 | 2026-06-25 | DOC como produto principal | accepted | ADR-1 | - |',
      '| D-1 | 2026-06-25 | DOC como produto principal | superseded | ADR-1 | Substituída por D-3 |'));
    patch('decisions/adr/ADR-1.md', (s) => s.replace('- **Status:** accepted', '- **Status:** superseded').replace('- **Substituída por:** -', '- **Substituída por:** ADR-3'));
    appendLn('decisions/DECISION_LOG.md', '| D-3 | 2026-06-25 | DOC como infraestrutura; wellness como tese principal | accepted | ADR-3 | Substitui D-1 |');
    W('decisions/adr/ADR-3.md', '# ADR-3 — DOC como infraestrutura; wellness como tese principal\n\n- **Status:** accepted\n- **Data:** 2026-06-25\n- **Decisão:** D-3\n- **Substitui:** ADR-1\n- **Substituída por:** -\n\n## Contexto\nEvidência de clientes + crescimento wellness.\n## Decisão\nDOC vira infraestrutura; wellness é a tese principal.\n## Consequências\nReposiciona o produto.\n');
    appendLn('audits/DRIFT_LOG.md', '| 2026-06-25 | mudança de direção | D-1 -> D-3 | DOC deixa de ser produto principal; vira infraestrutura |');
    patch('state/STATE.md', (s) => s.replace(/## Last Decision\r?\n[\s\S]*?(?=\r?\n## )/, '## Last Decision\n- D-3: DOC como infraestrutura; wellness como tese principal (ADR-3, substitui D-1).\n'));
  }, 'direction-change', ['DECISION_LOG.md', 'ADR-1.md', 'ADR-3.md', 'DRIFT_LOG.md', 'STATE.md']);

  // T11 — mudança de fase (STATE + CURRENT_PHASE coerentes)
  strategicTurn('T11 mudanca de fase', 'vamos seguir para a fase de discovery agora', (t) => {
    patch('state/CURRENT_PHASE.md', (s) => s.replace(/PHASE:\s*\d+/, 'PHASE: 2').replace(/NAME:\s*.+/, 'NAME: Discovery'));
    patch('state/STATE.md', (s) => s.replace(/## Current Phase\r?\n[\s\S]*?(?=\r?\n## )/, '## Current Phase\n2 - Discovery\n'));
    appendLn('state/CONTEXT_LEDGER.md', '| 2026-06-25 | PHASE | 0 -> 2 (Discovery) | CURRENT_PHASE.md, STATE.md |');
  }, 'context', ['CURRENT_PHASE.md', 'STATE.md']);

  // T12 — evidência confirma H-1 (vira em teste/confirmada)
  strategicTurn('T12 confirma hipotese', 'os dados mostram que CAC wellness e 30% menor, confirma a hipotese', (t) => {
    patch('hypotheses/HYPOTHESES.md', (s) => s.replace(/(### H-1[\s\S]*?- \*\*Status:\*\* )aberta/, '$1confirmada'));
    appendLn('research/RESEARCH_INDEX.md', '| 2026-06-25 | CAC wellness 30% menor | dados internos | confirma H-1 |');
  }, 'evidence', ['HYPOTHESES.md', 'RESEARCH_INDEX.md']);

  // T13 — nochange explícito (exploração marcada via nochange.js)
  {
    const turn = runUps('so relembrando: qual era a fase atual mesmo?');
    runNochange();
    const code = runStop();
    const t2 = JSON.parse(fs.readFileSync(ctPath, 'utf8'));
    check('turno [T13 nochange] status=nochange e Stop exit 0', t2.status === 'nochange' && code === 0);
  }

  // T14..T20 — mais turnos estratégicos variados (decisões/hipóteses/evidências/ações)
  const extra = [
    ['T14 acao', 'temos que fazer um landing page de wellness', (t) => patch('execution/NEXT_ACTIONS.md', (s) => s.replace(/## Agora\r?\n/, '## Agora\n\n- [ ] **Criar landing page wellness.** Dono: você. Pronto quando: no ar.\n')), 'action', ['NEXT_ACTIONS.md']],
    ['T15 hipotese', 'acho que B2B paga mais que B2C nesse nicho', (t) => appendLn('hypotheses/HYPOTHESES.md', '### H-4\n- **Enunciado:** B2B paga mais que B2C no nicho wellness.\n- **Status:** aberta\n- **Evidência / origem:** intuição.\n- **Data:** 2026-06-25\n- **Research:** -\n'), 'hypothesis', ['HYPOTHESES.md']],
    ['T16 evidencia', 'a pesquisa mostrou ticket B2B 3x maior', (t) => appendLn('research/RESEARCH_INDEX.md', '| 2026-06-25 | ticket B2B 3x maior | benchmark | liga H-4 |'), 'evidence', ['RESEARCH_INDEX.md']],
    ['T17 decisao', 'vamos priorizar B2B como canal primario', (t) => { appendLn('decisions/DECISION_LOG.md', '| D-4 | 2026-06-25 | B2B como canal primário | accepted | ADR-4 | - |'); W('decisions/adr/ADR-4.md', '# ADR-4 — B2B como canal primário\n\n- **Status:** accepted\n- **Data:** 2026-06-25\n- **Decisão:** D-4\n- **Substitui:** -\n- **Substituída por:** -\n\n## Contexto\nTicket B2B maior.\n## Decisão\nB2B primário.\n## Consequências\nFunil B2B.\n'); }, 'decision', ['DECISION_LOG.md', 'ADR-4.md']],
    ['T18 evidencia', 'descobrimos que ciclo de venda B2B e longo', (t) => appendLn('research/RESEARCH_INDEX.md', '| 2026-06-25 | ciclo B2B longo | call | risco D-4 |'), 'evidence', ['RESEARCH_INDEX.md']],
    ['T19 acao', 'preciso fazer um roteiro de outbound B2B', (t) => patch('execution/NEXT_ACTIONS.md', (s) => s.replace(/## Agora\r?\n/, '## Agora\n\n- [ ] **Roteiro de outbound B2B.** Dono: você. Pronto quando: 1 sequência pronta.\n')), 'action', ['NEXT_ACTIONS.md']],
    ['T20 hipotese', 'talvez precisemos de um onboarding assistido, nao tenho certeza', (t) => appendLn('hypotheses/HYPOTHESES.md', '### H-5\n- **Enunciado:** Onboarding assistido melhora ativação B2B.\n- **Status:** aberta\n- **Evidência / origem:** hipótese.\n- **Data:** 2026-06-25\n- **Research:** -\n'), 'hypothesis', ['HYPOTHESES.md']],
  ];
  for (const [label, prompt, applyFn, cls, files] of extra) {
    strategicTurn(label, prompt, applyFn, cls, files);
  }

  // ---------- validação final das invariantes ----------
  console.log('  --- invariantes finais ---');

  // 1. todo turno estratégico tem receipt
  let allReceipts = true;
  for (const id of strategicTurnIds) {
    if (!lib.findReceipt(root, id)) { allReceipts = false; console.log('    (sem receipt: ' + id + ')'); }
  }
  check('todo turno estratégico tem Turn Receipt', allReceipts);

  // 2. anchor-doctor final exit 0 (cobre: nenhuma decisão accepted sem ADR,
  //    nenhuma hipótese como decisão, fase consistente, NEXT_ACTIONS pendente)
  const doctor = lib.runDoctor(root);
  if (doctor.exit !== 0) console.log(doctor.out);
  check('anchor-doctor final exit 0', doctor.exit === 0);

  // 3. decisão substituída está superseded com sucessora
  const dlog = R('decisions/DECISION_LOG.md');
  check('decisão substituída (D-1) está superseded e aponta D-3',
    /\|\s*D-1\s*\|[^\n]*\|\s*superseded\s*\|[^\n]*D-3/.test(dlog));

  // 4. nenhuma hipótese (H-) listada como decisão
  check('nenhuma hipótese listada no DECISION_LOG', !/^\s*\|\s*H-\d+\s*\|/m.test(dlog));

  // 5. STATE.md e CURRENT_PHASE.md consistentes (fase 2)
  const cpNum = (R('state/CURRENT_PHASE.md').match(/PHASE:\s*(\d+)/) || [])[1];
  const stNum = ((R('state/STATE.md').match(/## Current Phase\r?\n\s*(\d+)/) || [])[1]);
  check('STATE.md e CURRENT_PHASE.md na mesma fase', cpNum === stNum && cpNum === '2');

  // 6. NEXT_ACTIONS com ação pendente na seção Agora
  const na = R('execution/NEXT_ACTIONS.md');
  const agora = (na.match(/##\s*Agora([\s\S]*?)(?:\n##\s|$)/i) || [])[1] || '';
  check('NEXT_ACTIONS tem ação pendente em "Agora"', /[-*]\s+\[ \]\s+\S/.test(agora));
} catch (e) {
  ok = false;
  console.log('  ERRO inesperado: ' + (e && e.stack ? e.stack : e));
} finally {
  restore(snap);
}

if (!ok) failCount++;
console.log('');
console.log('Resultado: ' + pass + ' PASS, ' + failCount + ' FAIL');
process.exit(failCount ? 1 : 0);
