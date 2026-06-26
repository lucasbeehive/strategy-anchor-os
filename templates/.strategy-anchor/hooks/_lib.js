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

  lines.push('Lembre o ANCHOR LOOP: LOAD -> CLASSIFY -> CHECK DRIFT -> UPDATE -> RESPOND -> CHECKPOINT.');
  lines.push('Antes de responder algo estratégico, registre nos arquivos. Decisão sem ADR não existe; hipótese não é decisão.');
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

// Sinais heurísticos de prompt estratégico (texto já normalizado: minúsculas, sem acento).
const STRATEGIC_SIGNALS = [
  { re: /\bdecis/, label: 'decisão' },
  { re: /\bdecid/, label: 'decidir' },
  { re: /\bdecidimos\b/, label: 'decidimos' },
  { re: /\bhipotes/, label: 'hipótese' },
  { re: /\bmuda(r|nc|mos)?\b/, label: 'mudança' },
  { re: /\bnao vamos\b/, label: 'não vamos' },
  { re: /\bvamos (fazer|seguir|mudar|decidir|testar|rodar)\b/, label: 'vamos fazer' },
  { re: /\beviden/, label: 'evidência' },
  { re: /\bpesquis/, label: 'pesquisa' },
  { re: /\bdescobri\b/, label: 'descobri' },
  { re: /\bplano\b|\bplanej/, label: 'plano' },
  { re: /\bproximo passo\b|\bnext step\b/, label: 'próximo passo' },
  { re: /\bfeedback\b/, label: 'feedback' },
  { re: /\bcontexto\b/, label: 'contexto novo' },
  { re: /\bvalida/, label: 'validar' },
  { re: /\bestrateg/, label: 'estratégia' },
  { re: /\bproduto\b/, label: 'produto' },
  { re: /\bmarketing\b/, label: 'marketing' },
  { re: /\bcomercial\b/, label: 'comercial' },
  { re: /\bopera(c|ç)/, label: 'operação' },
  { re: /\bgtm\b/, label: 'GTM' },
  { re: /\bdoc\b/, label: 'DOC' },
];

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

// Classifica heuristicamente se o prompt exige atualização de estado.
function classifyPrompt(prompt) {
  const norm = normalizeText(prompt);
  if (!norm.trim()) {
    return { strategic_likely: false, requires_update: false, reason: 'prompt vazio' };
  }
  const matched = [];
  for (const sig of STRATEGIC_SIGNALS) {
    if (sig.re.test(norm)) matched.push(sig.label);
  }
  if (matched.length) {
    return {
      strategic_likely: true,
      requires_update: true,
      reason: 'sinais estratégicos: ' + matched.slice(0, 5).join(', '),
    };
  }
  return {
    strategic_likely: false,
    requires_update: false,
    reason: 'sem sinais estratégicos (provável pergunta exploratória ou comando técnico)',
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
    strategic_likely: c.strategic_likely,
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
