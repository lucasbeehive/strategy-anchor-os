#!/usr/bin/env node
'use strict';
/**
 * Strategy Anchor OS — instalador.
 *
 * Transforma QUALQUER pasta num workspace de estratégia ancorado:
 *   - copia .strategy-anchor/ (sistema, estado, decisões, hipóteses, etc.)
 *   - copia/mescla .claude/ (commands + settings.json com hooks)
 *   - cria CLAUDE.md e README.md (com backup se já existirem)
 *   - NUNCA sobrescreve arquivo existente sem backup
 *   - detecta instalação prévia
 *   - registra tudo em .strategy-anchor/audits/INSTALL_LOG.md
 *
 * Uso:
 *   node install-strategy-anchor.js [--target <dir>] [--force] [--no-hooks] [--dry-run]
 *
 * Sem dependências externas. Node puro (Python não é necessário).
 */
const fs = require('fs');
const path = require('path');

// ---------------- args ----------------
const argv = process.argv.slice(2);
const opt = { target: process.cwd(), force: false, noHooks: false, dryRun: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--target') opt.target = path.resolve(argv[++i]);
  else if (a === '--force') opt.force = true;
  else if (a === '--no-hooks') opt.noHooks = true;
  else if (a === '--dry-run') opt.dryRun = true;
  else if (a === '-h' || a === '--help') { printHelp(); process.exit(0); }
  else { console.error('Argumento desconhecido: ' + a); process.exit(1); }
}

const SRC = path.join(__dirname, 'templates');
const DST = opt.target;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const today = new Date().toISOString().slice(0, 10);
const log = [];

function printHelp() {
  console.log([
    'Strategy Anchor OS — instalador',
    '',
    'node install-strategy-anchor.js [opções]',
    '  --target <dir>   pasta destino (padrão: diretório atual)',
    '  --force          sobrescreve arquivos existentes (sempre faz backup antes)',
    '  --no-hooks       não instala os hooks do Claude Code (.claude/settings.json)',
    '  --dry-run        mostra o que faria, sem escrever nada',
    '  -h, --help       esta ajuda',
  ].join('\n'));
}

function rel(p) { return path.relative(DST, p) || '.'; }
function note(msg) { log.push(msg); console.log(msg); }

function ensureDir(dir) {
  if (opt.dryRun) { note('[dry] mkdir ' + rel(dir)); return; }
  fs.mkdirSync(dir, { recursive: true });
}

function backup(file) {
  const bak = file + '.bak-' + stamp;
  if (opt.dryRun) { note('[dry] backup ' + rel(file) + ' -> ' + path.basename(bak)); return bak; }
  fs.copyFileSync(file, bak);
  note('backup: ' + rel(file) + ' -> ' + path.basename(bak));
  return bak;
}

function copyFile(srcFile, dstFile) {
  ensureDir(path.dirname(dstFile));
  const exists = fs.existsSync(dstFile);
  if (exists) {
    // não sobrescreve sem backup; só sobrescreve com --force (e backup)
    if (!opt.force) {
      note('mantido (já existe, use --force p/ sobrescrever): ' + rel(dstFile));
      return 'kept';
    }
    backup(dstFile);
  }
  if (opt.dryRun) { note('[dry] copy ' + rel(dstFile)); return exists ? 'overwritten' : 'created'; }
  fs.copyFileSync(srcFile, dstFile);
  note((exists ? 'sobrescrito: ' : 'criado: ') + rel(dstFile));
  return exists ? 'overwritten' : 'created';
}

function walk(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// ---------------- pré-checagens ----------------
if (!fs.existsSync(SRC)) {
  console.error('FALHA: pasta templates/ não encontrada ao lado do instalador.');
  process.exit(1);
}
ensureDir(DST);

const saDir = path.join(DST, '.strategy-anchor');
const alreadyInstalled = fs.existsSync(saDir);
note('== Strategy Anchor OS — instalação ==');
note('destino: ' + DST);
note('modo: ' + (opt.dryRun ? 'DRY-RUN' : 'real') + (opt.force ? ' +force' : '') + (opt.noHooks ? ' +no-hooks' : ''));
if (alreadyInstalled) {
  note('AVISO: já existe instalação (.strategy-anchor/ presente). Arquivos existentes serão preservados' + (opt.force ? ' (com backup, pois --force)' : ' — use --force para atualizar') + '.');
}

// ---------------- copiar .strategy-anchor/ ----------------
const srcSA = path.join(SRC, '.strategy-anchor');
let created = 0, kept = 0, overwritten = 0;
for (const f of walk(srcSA)) {
  const r = copyFile(f, path.join(DST, '.strategy-anchor', path.relative(srcSA, f)));
  if (r === 'created') created++; else if (r === 'kept') kept++; else if (r === 'overwritten') overwritten++;
}

// ---------------- copiar .claude/ (commands sempre; settings só se hooks) ----------------
const srcClaude = path.join(SRC, '.claude');
if (fs.existsSync(srcClaude)) {
  for (const f of walk(srcClaude)) {
    const relPath = path.relative(srcClaude, f);
    if (opt.noHooks && relPath === 'settings.json') { note('pulado (--no-hooks): .claude/settings.json'); continue; }
    if (relPath === 'settings.json') {
      mergeSettings(f, path.join(DST, '.claude', 'settings.json'));
    } else {
      const r = copyFile(f, path.join(DST, '.claude', relPath));
      if (r === 'created') created++; else if (r === 'kept') kept++; else if (r === 'overwritten') overwritten++;
    }
  }
}

// ---------------- CLAUDE.md (com backup) ----------------
const srcClaudeMd = path.join(SRC, 'CLAUDE.md');
if (fs.existsSync(srcClaudeMd)) {
  const dstClaudeMd = path.join(DST, 'CLAUDE.md');
  if (fs.existsSync(dstClaudeMd)) {
    // não sobrescreve CLAUDE.md do usuário: faz backup e ANEXA referência se ainda não tiver
    const cur = opt.dryRun ? '' : fs.readFileSync(dstClaudeMd, 'utf8');
    if (cur.includes('Strategy Anchor OS')) {
      note('CLAUDE.md já referencia o Strategy Anchor OS — mantido.');
    } else {
      backup(dstClaudeMd);
      const add = '\n\n---\n\n' + fs.readFileSync(srcClaudeMd, 'utf8');
      if (!opt.dryRun) fs.appendFileSync(dstClaudeMd, add);
      note('CLAUDE.md existente: anexado bloco do Strategy Anchor OS.');
    }
  } else {
    copyFile(srcClaudeMd, dstClaudeMd);
    created++;
  }
}

// ---------------- README.md (com backup) ----------------
const srcReadme = path.join(SRC, 'README.md');
if (fs.existsSync(srcReadme)) {
  const dstReadme = path.join(DST, 'README.md');
  if (fs.existsSync(dstReadme)) {
    // não sobrescreve README do usuário: faz backup e ANEXA o bloco se ainda não tiver
    const cur = opt.dryRun ? '' : fs.readFileSync(dstReadme, 'utf8');
    if (cur.includes('Strategy Anchor OS')) {
      note('README.md já referencia o Strategy Anchor OS — mantido.');
    } else {
      backup(dstReadme);
      const add = '\n\n---\n\n' + fs.readFileSync(srcReadme, 'utf8');
      if (!opt.dryRun) fs.appendFileSync(dstReadme, add);
      note('README.md existente: anexado bloco do Strategy Anchor OS (Como começar).');
    }
  } else {
    copyFile(srcReadme, dstReadme);
    created++;
  }
}

// ---------------- log de instalação ----------------
writeInstallLog();

note('');
note('Resumo: ' + created + ' criados, ' + kept + ' mantidos, ' + overwritten + ' sobrescritos.');
if (!opt.dryRun) {
  note('Validando instalação...');
  const { execFileSync } = require('child_process');
  try {
    const out = execFileSync(process.execPath, [path.join(DST, '.strategy-anchor', 'tests', 'validate.js'), '--root', DST], { encoding: 'utf8' });
    process.stdout.write(out);
    note('anchor-doctor: OK (exit 0).');
  } catch (e) {
    process.stdout.write((e.stdout || '') + (e.stderr || ''));
    note('anchor-doctor: exit ' + (e.status == null ? '?' : e.status) + '. Reveja os arquivos apontados.');
  }
}
note('');
note('Pronto. Abra o Claude Code nesta pasta e rode /anchor-status (ou /anchor-resume).');

// ---------------- helpers ----------------
function mergeSettings(srcFile, dstFile) {
  if (!fs.existsSync(dstFile)) {
    copyFile(srcFile, dstFile);
    created++;
    return;
  }
  // já existe settings.json: mesclar SÓ os hooks do Strategy Anchor, preservando os do usuário
  if (opt.dryRun) { note('[dry] merge .claude/settings.json (hooks por evento, preservando existentes)'); return; }
  let cur, srcJson;
  try { srcJson = JSON.parse(fs.readFileSync(srcFile, 'utf8')); }
  catch (e) {
    note('template settings.json inválido — pulei o merge de hooks.');
    return;
  }
  try { cur = JSON.parse(fs.readFileSync(dstFile, 'utf8')); }
  catch (e) {
    note('settings.json existente inválido — não mexi. Adicione os hooks manualmente (veja templates/.claude/settings.json).');
    return;
  }
  if (cur.hooks && JSON.stringify(cur.hooks).includes('strategy-anchor')) {
    note('.claude/settings.json já tem os hooks do Strategy Anchor — mantido.');
    return;
  }
  backup(dstFile);
  cur.hooks = cur.hooks || {};
  // merge por evento: concatena os arrays do usuário com os nossos, sem duplicar comandos
  for (const event of Object.keys(srcJson.hooks || {})) {
    const ours = srcJson.hooks[event] || [];
    const theirs = Array.isArray(cur.hooks[event]) ? cur.hooks[event] : [];
    const seen = new Set(JSON.stringify(theirs).match(/strategy-anchor[^"']*/g) || []);
    const toAdd = ours.filter(o => !seen.has(JSON.stringify(o)) && !JSON.stringify(theirs).includes(JSON.stringify(o)));
    cur.hooks[event] = theirs.concat(toAdd);
  }
  fs.writeFileSync(dstFile, JSON.stringify(cur, null, 2) + '\n');
  note('.claude/settings.json: hooks do Strategy Anchor mesclados (existentes preservados).');
}

function writeInstallLog() {
  const logPath = path.join(DST, '.strategy-anchor', 'audits', 'INSTALL_LOG.md');
  const header = '# INSTALL LOG — Strategy Anchor OS\n\n| data | ação | destino | modo | criados | mantidos | sobrescritos |\n|---|---|---|---|---|---|---|\n';
  const row = '| ' + today + ' | ' + (alreadyInstalled ? 'reinstalação/atualização' : 'instalação') + ' | ' + DST + ' | ' + (opt.dryRun ? 'dry-run' : 'real') + (opt.force ? '+force' : '') + ' | ' + created + ' | ' + kept + ' | ' + overwritten + ' |\n';
  if (opt.dryRun) { note('[dry] registraria em .strategy-anchor/audits/INSTALL_LOG.md'); return; }
  let content;
  if (fs.existsSync(logPath)) {
    content = fs.readFileSync(logPath, 'utf8');
    if (!content.startsWith('# INSTALL LOG')) content = header + content;
    content += row;
  } else {
    content = header + row;
  }
  ensureDir(path.dirname(logPath));
  fs.writeFileSync(logPath, content);
  note('registrado em .strategy-anchor/audits/INSTALL_LOG.md');
}
