'use strict';
/**
 * Lib compartilhada dos hooks do Strategy Anchor OS.
 * Node puro, sem dependências. Lê os arquivos canônicos e monta o contexto a injetar.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function projectRoot() {
  const env = process.env.CLAUDE_PROJECT_DIR;
  if (env && fs.existsSync(path.join(env, '.strategy-anchor'))) return env;
  // sobe a partir do cwd procurando .strategy-anchor
  let dir = process.cwd();
  for (let i = 0; i < 30; i++) {
    if (fs.existsSync(path.join(dir, '.strategy-anchor'))) return dir;
    const p = path.dirname(dir);
    if (p === dir) break;
    dir = p;
  }
  return env || process.cwd();
}

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch (e) { return ''; }
}

function safeRead(root, rel) {
  try { return fs.readFileSync(path.join(root, '.strategy-anchor', rel), 'utf8'); }
  catch (e) { return null; }
}

function firstSection(md, header) {
  if (!md) return '';
  const re = new RegExp('^##\\s+' + header.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '\\s*$([\\s\\S]*?)(?:\\n##\\s|$)', 'mi');
  const m = md.match(re);
  return m ? m[1].trim() : '';
}

function runDoctor(root) {
  const script = path.join(root, '.strategy-anchor', 'tests', 'validate.js');
  // fail-closed: sem validador não há como provar o estado -> trata como FAIL (exit 2)
  if (!fs.existsSync(script)) return { exit: 2, out: '✗ anchor-doctor ausente (não é possível provar o estado)' };
  try {
    const out = execFileSync(process.execPath, [script, '--root', root], { encoding: 'utf8' });
    return { exit: 0, out };
  } catch (e) {
    return { exit: e.status == null ? 2 : e.status, out: (e.stdout || '') + (e.stderr || '') };
  }
}

function buildContext(root, opts) {
  opts = opts || {};
  const state = safeRead(root, 'state/STATE.md');
  const phase = safeRead(root, 'state/CURRENT_PHASE.md');
  const next = safeRead(root, 'execution/NEXT_ACTIONS.md');
  const handoff = safeRead(root, 'handoffs/HANDOFF.md');

  let phaseLine = '(desconhecida)';
  if (phase) {
    const pm = phase.match(/PHASE:\s*(\d+)/i);
    const nm = phase.match(/NAME:\s*(.+)/i);
    phaseLine = (pm ? pm[1] : '?') + (nm ? ' - ' + nm[1].trim() : '');
  }

  const lines = [];
  lines.push('# STRATEGY ANCHOR — estado atual (fonte da verdade = arquivos, não esta conversa)');
  lines.push('');
  lines.push('Fase atual: ' + phaseLine);
  const problem = firstSection(state, 'Problem / Mandate');
  if (problem) { lines.push('Problema/Mandato: ' + problem.split('\n')[0]); }
  const lastDec = firstSection(state, 'Last Decision');
  if (lastDec) { lines.push('Última decisão: ' + lastDec.split('\n')[0]); }
  const nextStep = firstSection(state, 'Next Step');
  if (nextStep) { lines.push('Próximo passo (STATE): ' + nextStep.split('\n')[0]); }
  const dnf = firstSection(state, 'Do Not Forget');
  if (dnf) { lines.push('Não esquecer: ' + dnf.split('\n').filter(Boolean).join(' | ')); }
  lines.push('');

  if (opts.includeNext && next) {
    lines.push('## NEXT_ACTIONS (resumo)');
    const agora = next.match(/##\s*Agora([\s\S]*?)(?:\n##\s|$)/i);
    lines.push((agora ? agora[1] : next).trim().split('\n').slice(0, 8).join('\n'));
    lines.push('');
  }

  if (opts.includeHandoff && handoff) {
    lines.push('## HANDOFF (último ritual de passagem)');
    lines.push(handoff.trim().split('\n').slice(0, 24).join('\n'));
    lines.push('');
  }

  if (opts.includeDoctor) {
    const d = runDoctor(root);
    lines.push('## anchor-doctor: exit ' + d.exit + (d.exit === 2 ? ' (FAIL-CLOSED — estado quebrado, corrija antes de avançar)' : d.exit === 1 ? ' (WARN)' : ' (OK)'));
    if (d.exit && d.exit !== 0) {
      lines.push(d.out.split('\n').filter(l => /[✗!]/.test(l)).join('\n'));
    }
    lines.push('');
  }

  lines.push('## AUTO CAPTURE MODE (padrão — sem slash command)');
  lines.push('Capture automaticamente: detecte se este input é DECISÃO / HIPÓTESE / EVIDÊNCIA / MUDANÇA DE DIREÇÃO / AÇÃO e ATUALIZE os arquivos canônicos certos ANTES de responder. NÃO peça para o usuário rodar slash command — eles são apenas overrides manuais.');
  if (opts.captureSuggestion && opts.captureSuggestion !== 'likely_exploratory') {
    lines.push('Sugestão heurística deste turno: ' + opts.captureSuggestion + ' -> atualizar: ' + (CAPTURE_HINTS[opts.captureSuggestion] || '(ver ANCHOR_LOOP)') + '.');
    if (opts.captureSuggestion === 'likely_direction_change') {
      lines.push('Mudança de direção: rode CHECK DRIFT antes de aceitar; se substitui decisão vigente, crie ADR novo e marque a antiga como superseded.');
    }
  }
  lines.push('');
  lines.push('Lembre o ANCHOR LOOP: LOAD -> CLASSIFY -> CHECK DRIFT -> UPDATE -> RESPOND -> CHECKPOINT.');
  lines.push('Decisão sem ADR não existe; hipótese não é decisão. Slash commands (/anchor-decide etc.) são opcionais.');
  return lines.join('\n');
}

function emitContext(eventName, context) {
  const payload = {
    hookSpecificOutput: {
      hookEventName: eventName,
      additionalContext: context,
    },
  };
  process.stdout.write(JSON.stringify(payload));
}

// ===========================================================================
// TURN UPDATE GATE — disciplina por turno
// O anchor-doctor valida o ESTADO. O Turn Update Gate valida a DISCIPLINA do
// turno: se um prompt parece estratégico, algum arquivo canônico tem de ter
// sido tocado neste turno; senão o Stop hook falha fechado.
// ===========================================================================

// Arquivos canônicos para efeito do gate (modificação = trabalho registrado).
const CANON_FOR_GATE = [
  'state/STATE.md',
  'state/CURRENT_PHASE.md',
  'state/CONTEXT_LEDGER.md',
  'decisions/DECISION_LOG.md',
  'hypotheses/RULES.md',
  'hypotheses/HYPOTHESES.md',
  'hypotheses/REJECTED.md',
  'research/RESEARCH_INDEX.md',
  'brainstorm/IDEAS.md',
  'execution/NEXT_ACTIONS.md',
  'handoffs/HANDOFF.md',
  'audits/DRIFT_LOG.md',
  'audits/AUDIT_LOG.md',
];

// AUTO CAPTURE MODE — sinais de intenção por categoria (texto normalizado: minúsculas, sem acento).
// A ordem das regras É a ordem de prioridade (a primeira que casar vira a sugestão principal).
// IMPORTANTE: aqui só entram sinais de INTENÇÃO (decisão, hipótese, evidência, mudança de direção,
// ação). Palavras de tópico soltas (produto, marketing, estratégia) NÃO disparam o gate sozinhas —
// senão uma pergunta exploratória ("quais opções estratégicas temos?") seria tratada como decisão.
const CAPTURE_RULES = [
  { cat: 'likely_direction_change', res: [
    /\bmudei de ideia\b/, /\bnao e mais isso\b/, /\bvamos trocar\b/, /\btrocar de\b/,
    /\bisso substitui\b/, /\bsubstitui a\b/, /\besquece o caminho anterior\b/,
    /\besquece a (ideia|abordagem) anterior\b/, /\bcaminho anterior caiu\b/,
    /\bnova direcao\b/, /\bvamos pivotar\b/, /\bpivotar\b/, /\bisso invalida\b/,
    /\bisso contradiz\b/, /\bmuda para\b/, /\bfica suspens[oa]\b/, /\bsuspende[r]? a decisao\b/,
    /\bnao vamos mais\b/,
  ]},
  { cat: 'likely_decision', res: [
    /\bvamos fazer\b/, /\bfech(a|ou) assim\b/, /\bdecidi(mos|do|r)?\b/,
    /\bbate[r]? o martelo\b/, /\bmartelo batido\b/, /\bsegue (por )?esse caminho\b/,
    /\bseguir por esse\b/, /\bvamos seguir\b/, /\bvamos priorizar\b/, /\bpriorizar\b/,
    /\bcomo secundari[oa]\b/, /\bvira a tese\b/, /\btese principal\b/, /\bessa e a direcao\b/,
    /\bvamos usar esse posicionamento\b/, /\bo produto vai ser\b/, /\ba estrategia agora e\b/,
    /\bestrategia agora\b/, /\bvamos focar\b/, /\bfocar em\b/, /\btira(r)? isso do escopo\b/,
    /\bnao entra mais\b/, /\bfora do escopo\b/, /\bvamos com\b/, /\bdeixa[r]? .* secundari/,
  ]},
  { cat: 'likely_evidence', res: [
    /\bdescobri(mos|u)?\b/, /\bpesquisa mostrou\b/, /\bo cliente (falou|disse)\b/,
    /\bna call\b/, /\bos? dados mostram\b/, /\bperplexity\b/, /\bcodex\b/,
    /\bo time (comentou|falou|disse)\b/, /\bmercado parece\b/, /\bteve feedback\b/,
    /\bfeedback de\b/, /\bsegundo a pesquisa\b/, /\bevidencia\b/,
  ]},
  { cat: 'likely_hypothesis', res: [
    /\bacho que\b/, /\btalvez\b/, /\bpode ser que\b/, /\bminha hipotese\b/, /\bhipotese e\b/,
    /\bprecisa(mos)? validar\b/, /\bvalidar se\b/, /\bnao tenho certeza\b/, /\baparentemente\b/,
    /\bparece que\b/, /\bsuspeito que\b/, /\bimagino que\b/,
  ]},
  { cat: 'likely_action', res: [
    /\bproximo passo\b/, /\bproxima acao\b/, /\bpreciso fazer\b/, /\btemos que fazer\b/,
    /\bcriar (uma )?tarefa\b/, /\banota[r]? que\b/, /\bto-?do\b/,
  ]},
];

// Hints de captura por categoria — quais arquivos canônicos o agente deve atualizar.
const CAPTURE_HINTS = {
  likely_decision: 'DECISION_LOG.md + ADR (se dói reverter) + STATE.md + NEXT_ACTIONS.md (se gera ação) + HANDOFF.md + CONTEXT_LEDGER.md',
  likely_hypothesis: 'HYPOTHESES.md (com Status) + STATE.md + NEXT_ACTIONS/Open Questions (se precisa validar)',
  likely_evidence: 'RESEARCH_INDEX.md (com fonte) + ligar à hipótese/decisão + STATE.md (se muda o entendimento)',
  likely_direction_change: 'CHECK DRIFT contra decisões vigentes; se substitui: novo ADR + antiga superseded + DECISION_LOG.md + STATE.md + NEXT_ACTIONS.md + DRIFT_LOG.md',
  likely_action: 'NEXT_ACTIONS.md / EXECUTION_PLAN.md',
  likely_exploratory: 'nada obrigatório; registre dúvida/hipótese se surgir algo novo relevante (pode virar IDEAS.md)',
};

function normalizeText(s) {
  return (s == null ? '' : String(s)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function shortHash(s) {
  // djb2 — só para identificar o prompt, não é criptográfico
  let h = 5381;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

function summarize(s) {
  const one = String(s || '').replace(/\s+/g, ' ').trim();
  return one.length > 80 ? one.slice(0, 77) + '...' : one;
}

function isQuestion(norm) {
  if (/\?\s*$/.test(norm)) return true;
  return /^(quais|qual|como|o que|que |quando|onde|por que|porque|quem|sera que)\b/.test(norm.trim());
}

// Classifica heuristicamente o input (AUTO CAPTURE MODE): tipo provável + se exige registro.
function classifyPrompt(prompt) {
  const norm = normalizeText(prompt);
  if (!norm.trim()) {
    return { suggestion: 'likely_exploratory', requires_update: false, reason: 'prompt vazio', signals: [] };
  }
  const matched = [];
  for (const rule of CAPTURE_RULES) {
    if (rule.res.some(re => re.test(norm))) matched.push(rule.cat);
  }
  if (matched.length) {
    return {
      suggestion: matched[0], // CAPTURE_RULES já está em ordem de prioridade
      requires_update: true,
      reason: 'sinais de captura: ' + matched.join(', '),
      signals: matched,
    };
  }
  return {
    suggestion: 'likely_exploratory',
    requires_update: false,
    reason: isQuestion(norm) ? 'pergunta exploratória' : 'sem sinais de captura (provável exploração/comando técnico)',
    signals: ['likely_exploratory'],
  };
}

function currentTurnPath(root) {
  return path.join(root, '.strategy-anchor', 'runtime', 'current_turn.json');
}

// Grava runtime/current_turn.json a partir do prompt recebido.
function recordTurn(root, prompt) {
  const c = classifyPrompt(prompt);
  const now = new Date();
  const obj = {
    timestamp: now.toISOString(),
    timestamp_ms: now.getTime(),
    prompt_hash: shortHash(prompt || ''),
    prompt_summary: summarize(prompt || ''),
    suggestion: c.suggestion,           // likely_decision | likely_hypothesis | likely_evidence | likely_direction_change | likely_action | likely_exploratory
    signals: c.signals,
    strategic_likely: c.requires_update, // mantido por compatibilidade
    reason: c.reason,
    requires_update: c.requires_update,
  };
  const dir = path.dirname(currentTurnPath(root));
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
  fs.writeFileSync(currentTurnPath(root), JSON.stringify(obj, null, 2) + '\n');
  return obj;
}

function readCurrentTurn(root) {
  try { return JSON.parse(fs.readFileSync(currentTurnPath(root), 'utf8')); }
  catch (e) { return null; }
}

// Retorna o primeiro arquivo canônico modificado DEPOIS de sinceMs, ou null.
function anyCanonUpdatedAfter(root, sinceMs) {
  const sa = path.join(root, '.strategy-anchor');
  const files = CANON_FOR_GATE.slice();
  try {
    const adrDir = path.join(sa, 'decisions', 'adr');
    for (const f of fs.readdirSync(adrDir)) {
      if (f.endsWith('.md')) files.push('decisions/adr/' + f);
    }
  } catch (e) {}
  for (const rel of files) {
    try {
      const st = fs.statSync(path.join(sa, rel));
      if (st.mtimeMs > sinceMs) return rel;
    } catch (e) {}
  }
  return null;
}

module.exports = {
  projectRoot, readStdin, safeRead, firstSection, runDoctor, buildContext, emitContext,
  classifyPrompt, recordTurn, readCurrentTurn, anyCanonUpdatedAfter, currentTurnPath,
  CANON_FOR_GATE,
};
