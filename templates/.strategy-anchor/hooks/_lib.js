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

module.exports = { projectRoot, readStdin, safeRead, firstSection, runDoctor, buildContext, emitContext };
