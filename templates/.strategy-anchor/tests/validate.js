#!/usr/bin/env node
/**
 * anchor-doctor — validador determinístico e fail-closed do Strategy Anchor OS.
 *
 * NÃO infere, NÃO adivinha, NÃO "conserta". Só checa invariantes sobre os arquivos.
 * É a camada que veta o LLM: se o estado não pode ser provado pelos arquivos, falha.
 *
 * Exit codes:
 *   0 = OK (estado saudável)
 *   1 = WARN (avisos, mas não quebrado)
 *   2 = FAIL-CLOSED (invariante violada; estado não confiável)
 *
 * Uso:
 *   node .strategy-anchor/tests/validate.js [--root <dir>] [--json]
 */
'use strict';

const fs = require('fs');
const path = require('path');

// ---- localizar a raiz da instalação (a pasta que contém .strategy-anchor) ----
function findRoot(startDir) {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 30; i++) {
    if (fs.existsSync(path.join(dir, '.strategy-anchor'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

const args = process.argv.slice(2);
let rootArg = null;
let asJson = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') rootArg = args[++i];
  else if (args[i] === '--json') asJson = true;
}

// Se chamado de dentro de .strategy-anchor/tests, sobe até achar a raiz.
const startDir = rootArg || process.cwd();
let ROOT = findRoot(startDir);
if (!ROOT) {
  // fallback: a partir da localização do próprio script (.../.strategy-anchor/tests)
  ROOT = findRoot(path.join(__dirname, '..', '..'));
}
if (!ROOT) {
  console.error('FAIL: não encontrei .strategy-anchor/ a partir de ' + startDir);
  process.exit(2);
}

const SA = path.join(ROOT, '.strategy-anchor');

const fails = [];
const warns = [];
function fail(msg) { fails.push(msg); }
function warn(msg) { warns.push(msg); }

function read(rel) {
  const p = path.join(SA, rel);
  if (!fs.existsSync(p)) return null;
  try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; }
}
function exists(rel) { return fs.existsSync(path.join(SA, rel)); }

// ---------------------------------------------------------------------------
// 1. Arquivos canônicos existem
// ---------------------------------------------------------------------------
const CANON = [
  'system/METHOD.md',
  'system/PHASES.md',
  'system/OPERATING_RULES.md',
  'system/ANCHOR_LOOP.md',
  'system/INSTALLATION.md',
  'system/VALIDATION_PROTOCOL.md',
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
  'execution/EXECUTION_PLAN.md',
  'handoffs/HANDOFF.md',
  'audits/AUDIT_LOG.md',
  'audits/DRIFT_LOG.md',
  'audits/VALIDATION_REPORT.md',
];
for (const f of CANON) {
  if (!exists(f)) fail('Arquivo canônico ausente: .strategy-anchor/' + f);
}

// ---------------------------------------------------------------------------
// 2. STATE.md tem todas as seções obrigatórias
// ---------------------------------------------------------------------------
const REQUIRED_STATE_SECTIONS = [
  'Current Phase',
  'Problem / Mandate',
  'Done',
  'In Flight',
  'Blocked',
  'Last Decision',
  'Next Step',
  'Open Questions',
  'Constraints',
  'Do Not Forget',
];
const state = read('state/STATE.md');
if (state == null) {
  fail('STATE.md ilegível.');
} else {
  const headers = (state.match(/^##\s+(.+)$/gm) || []).map(h => h.replace(/^##\s+/, '').trim());
  for (const sec of REQUIRED_STATE_SECTIONS) {
    if (!headers.some(h => h.toLowerCase() === sec.toLowerCase())) {
      fail('STATE.md sem a seção obrigatória: "## ' + sec + '"');
    }
  }
}

// ---------------------------------------------------------------------------
// 3. CURRENT_PHASE.md tem fase válida (0-10)
// ---------------------------------------------------------------------------
const cp = read('state/CURRENT_PHASE.md');
if (cp == null) {
  fail('CURRENT_PHASE.md ilegível.');
} else {
  // line-anchored: evita capturar "OLD_PHASE: 0", "PHASE: 10abc", ou menção em texto
  const m = cp.match(/^\s*PHASE:\s*(\d+)\s*$/im);
  if (!m) {
    fail('CURRENT_PHASE.md sem linha "PHASE: <n>" bem-formada (linha própria, só o número).');
  } else {
    const n = parseInt(m[1], 10);
    if (!(n >= 0 && n <= 10)) fail('CURRENT_PHASE.md com fase inválida: ' + n + ' (válido 0-10).');
  }
}

// ---------------------------------------------------------------------------
// 4. NEXT_ACTIONS.md não está vazio (tem ação concreta)
// ---------------------------------------------------------------------------
const na = read('execution/NEXT_ACTIONS.md');
if (na == null) {
  fail('NEXT_ACTIONS.md ilegível.');
} else {
  // ação concreta = item de checklist "- [ ]" ou "- [x]" (não basta um bullet de nota)
  const hasCheckboxItem = /^\s*[-*]\s+\[[ xX]\]\s+\S/m.test(na);
  // exige pelo menos uma ação PENDENTE na seção "Agora"
  const agoraMatch = na.match(/##\s*Agora([\s\S]*?)(?:\n##\s|$)/i);
  const agoraHasOpenItem = agoraMatch ? /[-*]\s+\[ \]\s+\S/.test(agoraMatch[1]) : false;
  if (!hasCheckboxItem) {
    fail('NEXT_ACTIONS.md sem ação concreta (precisa de ao menos um item "- [ ] ...").');
  } else if (!agoraMatch) {
    fail('NEXT_ACTIONS.md sem a seção "## Agora".');
  } else if (!agoraHasOpenItem) {
    fail('NEXT_ACTIONS.md: seção "Agora" sem ação PENDENTE ("- [ ] ..."). O sistema não sabe o próximo passo.');
  }
}

// ---------------------------------------------------------------------------
// 5. HYPOTHESES.md: toda hipótese (### H-<n>) tem Status
// ---------------------------------------------------------------------------
const VALID_HYP_STATUS = ['aberta', 'em teste', 'confirmada', 'rejeitada'];
const hyp = read('hypotheses/HYPOTHESES.md');
const hypStatusById = {};
const rejectedHypIds = [];
if (hyp == null) {
  fail('HYPOTHESES.md ilegível.');
} else {
  // separa em blocos por heading "### H-<n>"
  const blocks = hyp.split(/^###\s+/m).slice(1);
  for (const b of blocks) {
    const idMatch = b.match(/^\s*(H-\d+)/);
    if (!idMatch) continue;
    const id = idMatch[1];
    // [ \t]* (não \s*) para o valor NÃO atravessar a quebra de linha e capturar a linha seguinte
    const sm = b.match(/-\s*\*\*Status:\*\*[ \t]*([^\n]*)/i);
    if (!sm || sm[1].trim() === '') {
      fail('Hipótese ' + id + ' sem valor em "- **Status:**".');
    } else {
      const st = sm[1].trim().toLowerCase();
      hypStatusById[id] = st;
      const norm = st.replace(/\s+/g, ' ');
      if (!VALID_HYP_STATUS.includes(norm)) {
        // fail-closed: status não comprovável é estado inválido, não mero aviso
        fail('Hipótese ' + id + ' com Status inválido: "' + sm[1].trim() + '" (válidos: ' + VALID_HYP_STATUS.join(', ') + ').');
      }
      if (norm === 'rejeitada') rejectedHypIds.push(id);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. DECISION_LOG.md: decisões têm id + status; nenhum accepted sem ADR
// ---------------------------------------------------------------------------
const VALID_DEC_STATUS = ['proposed', 'accepted', 'superseded', 'rejected'];
const dlog = read('decisions/DECISION_LOG.md');
const decisionIds = [];
if (dlog == null) {
  fail('DECISION_LOG.md ilegível.');
} else {
  const lines = dlog.split(/\r?\n/);
  for (const line of lines) {
    if (!/^\s*\|\s*D-\d+\s*\|/.test(line)) continue;
    const cols = line.split('|').map(c => c.trim());
    // cols[0] = '' (antes do primeiro |). [1]=id [2]=data [3]=titulo [4]=status [5]=ADR [6]=substitui
    const id = cols[1];
    const status = (cols[4] || '').toLowerCase();
    const adr = cols[5] || '';
    decisionIds.push(id);
    if (!status) { fail('Decisão ' + id + ' sem status na tabela.'); continue; }
    if (!VALID_DEC_STATUS.includes(status)) {
      // fail-closed: status não comprovável é estado inválido, não mero aviso
      fail('Decisão ' + id + ' com status inválido: "' + cols[4] + '" (válidos: ' + VALID_DEC_STATUS.join(', ') + ').');
      continue;
    }
    if (status === 'accepted') {
      const adrId = (adr.match(/ADR-\d+/) || [])[0];
      if (!adrId) {
        fail('Decisão ' + id + ' está "accepted" mas não referencia um ADR na tabela.');
      } else if (!exists('decisions/adr/' + adrId + '.md')) {
        fail('Decisão ' + id + ' "accepted" referencia ' + adrId + ' mas decisions/adr/' + adrId + '.md não existe.');
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 7. Nenhuma hipótese listada como decisão accepted sem ADR
//    (uma H-id não pode aparecer como decisão accepted; decisão usa D-id + ADR)
// ---------------------------------------------------------------------------
if (dlog) {
  for (const line of dlog.split(/\r?\n/)) {
    const hmatch = line.match(/^\s*\|\s*(H-\d+)\s*\|/);
    if (hmatch) {
      fail('DECISION_LOG.md lista ' + hmatch[1] + ' como decisão. Hipótese não é decisão: promova via D-<id> + ADR.');
    }
  }
}

// ---------------------------------------------------------------------------
// 8. Toda hipótese com Status "rejeitada" precisa estar em REJECTED.md
//    (regra dura: caminho rejeitado não some, vai pro cemitério com motivo)
// ---------------------------------------------------------------------------
const rejected = read('hypotheses/REJECTED.md');
if (rejected == null) {
  if (rejectedHypIds.length) fail('REJECTED.md ilegível, mas há hipóteses rejeitadas: ' + rejectedHypIds.join(', '));
} else {
  for (const id of rejectedHypIds) {
    // precisa aparecer como id de tabela: "| H-<n> |" (não basta menção solta)
    const re = new RegExp('\\|\\s*' + id.replace('-', '\\-') + '\\s*\\|');
    if (!re.test(rejected)) {
      fail('Hipótese ' + id + ' está "rejeitada" em HYPOTHESES.md mas não consta em REJECTED.md (com motivo).');
    }
  }
}

// ---------------------------------------------------------------------------
// 9. Consistência de fase: STATE.md "## Current Phase" == CURRENT_PHASE.md
//    (o sistema não pode "achar" que está em duas fases ao mesmo tempo)
// ---------------------------------------------------------------------------
if (state != null && cp != null) {
  const cpNum = (cp.match(/^\s*PHASE:\s*(\d+)\s*$/im) || [])[1];
  const stPhaseBlock = state.match(/##\s*Current Phase([\s\S]*?)(?:\n##\s|$)/i);
  const stNum = stPhaseBlock ? (stPhaseBlock[1].match(/\d+/) || [])[0] : null;
  if (cpNum != null && stNum != null && cpNum !== stNum) {
    fail('Fase divergente: STATE.md diz fase ' + stNum + ' mas CURRENT_PHASE.md diz ' + cpNum + '.');
  }
}

// ---------------------------------------------------------------------------
// 10. Decisão accepted: o ADR referenciado precisa ter Status "accepted"
//     (não pode apontar pra um ADR que já foi superseded/rejected/proposed)
// ---------------------------------------------------------------------------
if (dlog) {
  for (const line of dlog.split(/\r?\n/)) {
    if (!/^\s*\|\s*D-\d+\s*\|/.test(line)) continue;
    const cols = line.split('|').map(c => c.trim());
    const id = cols[1];
    const status = (cols[4] || '').toLowerCase();
    if (status !== 'accepted') continue;
    const adrId = ((cols[5] || '').match(/ADR-\d+/) || [])[0];
    if (!adrId) continue; // já reportado na seção 6
    const adrBody = read('decisions/adr/' + adrId + '.md');
    if (adrBody == null) continue; // já reportado na seção 6
    const adrStatus = (adrBody.match(/\*\*Status:\*\*[ \t]*([a-z]+)/i) || [])[1];
    if (!adrStatus) {
      fail('Decisão ' + id + ' accepted aponta para ' + adrId + ' mas o ADR não declara "Status:".');
    } else if (adrStatus.toLowerCase() !== 'accepted') {
      fail('Decisão ' + id + ' está accepted mas ' + adrId + ' tem Status "' + adrStatus + '" (esperado accepted).');
    }
    // o ADR precisa pertencer a ESTA decisão (evita apontar para o ADR de outra)
    const adrOwner = ((adrBody.match(/\*\*Decisão:\*\*[ \t]*(D-\d+)/i) || [])[1] || '');
    if (adrOwner && adrOwner !== id) {
      fail('Decisão ' + id + ' aponta para ' + adrId + ', mas esse ADR pertence a ' + adrOwner + '.');
    }
  }
}

// ---------------------------------------------------------------------------
// 11. Fora da Fase 0: Problem / Mandate não pode ser placeholder/vazio
//     (se já saímos do Intake, o problema central tem que estar provado nos arquivos)
// ---------------------------------------------------------------------------
const PLACEHOLDER_RE = /\(preencher|a definir|ainda não definido|ainda nao definido|TODO|TBD|<.*>/i;
if (state != null && cp != null) {
  const phaseNum = parseInt((cp.match(/^\s*PHASE:\s*(\d+)\s*$/im) || [])[1], 10);
  if (phaseNum > 0) {
    const pm = state.match(/##\s*Problem\s*\/\s*Mandate([\s\S]*?)(?:\n##\s|$)/i);
    const body = pm ? pm[1].replace(/^\s*[-*>]\s*/gm, '').trim() : '';
    if (!body) {
      fail('STATE.md: "Problem / Mandate" vazio na fase ' + phaseNum + ' (fora da Fase 0 o problema precisa estar definido).');
    } else if (PLACEHOLDER_RE.test(body)) {
      fail('STATE.md: "Problem / Mandate" ainda é placeholder na fase ' + phaseNum + ' ("' + body.split('\n')[0].slice(0, 40) + '...").');
    }
  }
}

// ---------------------------------------------------------------------------
// 12. Decisão superseded precisa nomear a sucessora (rastro recíproco)
// ---------------------------------------------------------------------------
if (dlog) {
  for (const line of dlog.split(/\r?\n/)) {
    if (!/^\s*\|\s*D-\d+\s*\|/.test(line)) continue;
    const cols = line.split('|').map(c => c.trim());
    const id = cols[1];
    const status = (cols[4] || '').toLowerCase();
    if (status !== 'superseded') continue;
    const successor = (line.match(/D-\d+/g) || []).filter(d => d !== id)[0];
    if (!successor) {
      fail('Decisão ' + id + ' está "superseded" mas não nomeia a sucessora (ex.: "Substituída por D-<n>").');
    } else if (!decisionIds.includes(successor)) {
      fail('Decisão ' + id + ' aponta para sucessora ' + successor + ' que não consta no DECISION_LOG.');
    }
  }
}

// ---------------------------------------------------------------------------
// 13. Turn Update Gate (checagem LEVE — só WARN, nunca FAIL aqui).
//     O fail-closed do turno aberto é responsabilidade do Stop hook. Aqui só
//     avisamos se runtime/current_turn.json ficou requires_update=true velho
//     demais (turno estratégico possivelmente não fechado).
// ---------------------------------------------------------------------------
const TURN_STALE_MS = 24 * 60 * 60 * 1000; // 24h
const ctPath = path.join(SA, 'runtime', 'current_turn.json');
if (fs.existsSync(ctPath)) {
  let turn = null;
  try { turn = JSON.parse(fs.readFileSync(ctPath, 'utf8')); }
  catch (e) { warn('runtime/current_turn.json ilegível (JSON inválido) — o gate roda no Stop hook, não aqui.'); }
  if (turn && turn.requires_update === true && turn.status !== 'recorded' && turn.status !== 'nochange') {
    const ts = typeof turn.timestamp_ms === 'number' ? turn.timestamp_ms : Date.parse(turn.timestamp || '');
    if (ts && (Date.now() - ts) > TURN_STALE_MS) {
      warn('Turn Update Gate: current_turn.json com requires_update=true há mais de 24h — turno estratégico possivelmente sem fechamento (quem bloqueia é o Stop hook).');
    }
  }
}

// ---------------------------------------------------------------------------
// 13b. TURN RECEIPT BREACH (FAIL-CLOSED permanente).
//      Quando o Stop hook esgota o recovery sem receipt, ele registra um BREACH
//      em AUDIT_LOG.md ("BREACH turno <turn_id>"). Esse BREACH é a prova
//      determinística de que um turno estratégico fechou sem registro. Enquanto
//      NÃO existir um Turn Receipt do mesmo turn_id (heading "## Turn Receipt —
//      <id>" ou token "TURN_ID=<id>") em CONTEXT_LEDGER.md/AUDIT_LOG.md, o estado
//      é fail-closed. Escrever o receipt resolve o BREACH.
// ---------------------------------------------------------------------------
// Resolução de BREACH exige PROVA FORTE — não pode ser satisfeita por uma linha que
// é, ela própria, um marcador de nochange ou de BREACH (senão um `/anchor-nochange`
// ou o próprio texto do BREACH "limparia" a dívida de um turno estratégico).
// Aceita: (a) heading "## Turn Receipt — <id>"; ou (b) token TURN_ID=<id> numa linha
// que NÃO contém "nochange" nem "BREACH".
function hasReceipt(turnId) {
  const id = String(turnId).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp('^#{1,6}\\s*Turn Receipt\\s*[—–-]\\s*' + id + '\\b', 'm');
  const inline = new RegExp('TURN_ID\\s*[=:]\\s*' + id + '\\b');
  for (const rel of ['state/CONTEXT_LEDGER.md', 'audits/AUDIT_LOG.md']) {
    const txt = read(rel);
    if (txt == null) continue;
    if (heading.test(txt)) return true;
    for (const ln of txt.split(/\r?\n/)) {
      if (inline.test(ln) && !/nochange/i.test(ln) && !/BREACH/i.test(ln)) return true;
    }
  }
  return false;
}
const auditForBreach = read('audits/AUDIT_LOG.md');
if (auditForBreach) {
  const seenBreach = new Set();
  const breachRe = /BREACH\s+turno\s+(T-[0-9a-z]+-[0-9a-f]+)/gi;
  let mB;
  while ((mB = breachRe.exec(auditForBreach)) !== null) {
    const tid = mB[1];
    if (seenBreach.has(tid)) continue;
    seenBreach.add(tid);
    if (!hasReceipt(tid)) {
      fail('TURN RECEIPT BREACH: turno ' + tid + ' fechou sem Turn Receipt (registrado em AUDIT_LOG.md). ' +
        'Escreva o Turn Receipt do turn_id (heading "## Turn Receipt — ' + tid + '" ou token TURN_ID=' + tid + ') ' +
        'em CONTEXT_LEDGER.md ou AUDIT_LOG.md para sair do fail-closed.');
    }
  }
}

// ---------------------------------------------------------------------------
// 14. AUTO CAPTURE MODE: a documentação NÃO pode dizer que slash command é
//     obrigatório para registro normal. O fluxo padrão é captura automática;
//     slash commands são apenas overrides manuais / emergência.
//     FAIL se uma linha junta um /anchor-<comando de registro> com uma pista de
//     OBRIGAÇÃO e NÃO tem nenhuma pista de EXCEÇÃO (override/opcional/atalho...).
// ---------------------------------------------------------------------------
function normAccents(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
const SLASH_REG_RE = /\/anchor-(decide|hypo|hypothesis|research)\b/;
const OBLIG_RE = /(obrigat|sempre que|toda decis|toda hipotes|toda evidenc|precisa rodar|precisa usar|deve rodar|deve usar|tem que rodar|tem que usar|exige .*\/anchor|para registrar.*\brode\b|\brode\b.*para registrar|uma decisao sem registro nao existe|\b(use|usar|rode|rodar|via)\b[^.\n]*\/anchor|ato separado[^.\n]*\/anchor)/;
// exceções: override explícito; negação de obrigatoriedade ("nenhum é obrigatório");
// ou negação do imperativo ("NUNCA peça para rodar /anchor-...", "não use /anchor-...").
const EXEMPT_RE = /(override|opcional|apenas|atalho|manual|emergenc|auto.?capture|automat|(nao|nem|nenhum|sem)[^.]*obrigat|(nunca|jamais|nao|sem)[^.\n]*(use|usar|rode|rodar))/;

function gatherDocFiles() {
  const out = [];
  // system/*.md
  const sysDir = path.join(SA, 'system');
  if (fs.existsSync(sysDir)) {
    for (const f of fs.readdirSync(sysDir)) if (f.endsWith('.md')) out.push(path.join(sysDir, f));
  }
  // ROOT/CLAUDE.md
  const claudeMd = path.join(ROOT, 'CLAUDE.md');
  if (fs.existsSync(claudeMd)) out.push(claudeMd);
  // ROOT/.claude/commands/*.md
  const cmdDir = path.join(ROOT, '.claude', 'commands');
  if (fs.existsSync(cmdDir)) {
    for (const f of fs.readdirSync(cmdDir)) if (f.endsWith('.md')) out.push(path.join(cmdDir, f));
  }
  // .strategy-anchor/commands/*.md (tabela de referência, se existir)
  const saCmdDir = path.join(SA, 'commands');
  if (fs.existsSync(saCmdDir)) {
    for (const f of fs.readdirSync(saCmdDir)) if (f.endsWith('.md')) out.push(path.join(saCmdDir, f));
  }
  return out;
}
for (const fp of gatherDocFiles()) {
  let txt = null;
  try { txt = fs.readFileSync(fp, 'utf8'); } catch (e) { continue; }
  const linesArr = txt.split(/\r?\n/);
  for (let i = 0; i < linesArr.length; i++) {
    const norm = normAccents(linesArr[i]);
    if (SLASH_REG_RE.test(norm) && OBLIG_RE.test(norm) && !EXEMPT_RE.test(norm)) {
      const rel = path.relative(ROOT, fp).replace(/\\/g, '/');
      fail('AUTO CAPTURE: ' + rel + ':' + (i + 1) + ' sugere que slash command é OBRIGATÓRIO para registro. ' +
        'Reescreva como override manual (ex.: "Use /anchor-decide apenas como override; decisões claras são capturadas pelo Auto Capture Mode").');
    }
  }
}

// ---------------------------------------------------------------------------
// Relatório
// ---------------------------------------------------------------------------
const result = {
  root: ROOT,
  fails,
  warns,
  exit: fails.length ? 2 : (warns.length ? 1 : 0),
};

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log('anchor-doctor — Strategy Anchor OS');
  console.log('raiz: ' + ROOT);
  console.log('');
  if (fails.length) {
    console.log('FAIL (' + fails.length + '):');
    for (const f of fails) console.log('  ✗ ' + f);
  }
  if (warns.length) {
    console.log('WARN (' + warns.length + '):');
    for (const w of warns) console.log('  ! ' + w);
  }
  if (!fails.length && !warns.length) {
    console.log('OK — todas as invariantes passaram. Estado confiável.');
  }
  console.log('');
  console.log('exit ' + result.exit + (result.exit === 2 ? ' (FAIL-CLOSED)' : result.exit === 1 ? ' (WARN)' : ' (OK)'));
}

process.exit(result.exit);
