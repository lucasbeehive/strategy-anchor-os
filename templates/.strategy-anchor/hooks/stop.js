#!/usr/bin/env node
'use strict';
/**
 * Stop hook — ao fim de um turno do agente, faz DUAS travas fail-closed:
 *
 *  1. anchor-doctor (estado): se as invariantes dos arquivos estão quebradas
 *     (exit 2), bloqueia (exit 2) e manda corrigir antes de encerrar.
 *
 *  2. TURN RECEIPT GATE (disciplina): se o turno foi classificado como
 *     estratégico (requires_update=true), exige um TURN RECEIPT citando o
 *     turn_id em CONTEXT_LEDGER.md ou AUDIT_LOG.md. O mtime de um arquivo NÃO é
 *     prova suficiente — é só sinal auxiliar. Sem receipt:
 *       - tentativas 1..MAX_RECOVERY: exit 2 (stderr volta ao Claude pedindo o receipt);
 *       - recovery esgotado: NÃO finge sucesso e NÃO entra em loop infinito —
 *         registra um BREACH determinístico em AUDIT_LOG.md (que deixa o
 *         anchor-doctor fail-closed até alguém escrever o receipt) e para o
 *         agente com {"continue": false, "stopReason": ...} (parada explícita).
 *
 * stop_hook_active NÃO é mais bypass total: o limite de loop é o contador
 * recovery_attempts persistido em runtime/current_turn.json, não "passar batido".
 *
 * Referência (Perplexity/oficial): exit 2 em Stop bloqueia e devolve stderr ao
 * modelo; {"continue": false} para o agente com motivo visível; não há proteção
 * automática contra loop — o limite é responsabilidade do hook.
 */
const lib = require('./_lib.js');
try {
  const raw = lib.readStdin();
  let data = {};
  try { data = JSON.parse(raw || '{}'); } catch (e) {}

  const root = lib.projectRoot();

  // --- TRAVA 1: estado (anchor-doctor) ---
  const d = lib.runDoctor(root);
  if (d.exit === 2) {
    const probs = d.out.split('\n').filter(l => /✗/.test(l)).join('\n');
    process.stderr.write(
      'STRATEGY ANCHOR — anchor-doctor FAIL-CLOSED. O estado nos arquivos está quebrado:\n' +
      probs + '\n' +
      'Corrija os arquivos canônicos (.strategy-anchor/) antes de encerrar/avançar.\n'
    );
    process.exit(2);
  }

  // --- TRAVA 2: Turn Receipt Gate ---
  // Se o current_turn.json EXISTE mas está corrompido/truncado/adulterado, NÃO
  // trate como "sem turno => OK" (seria fail-open: bastaria corromper o JSON para
  // apagar a dívida de um turno estratégico). Fail-closed (exit 2) até o arquivo
  // voltar a ser legível e o turno ser provado/encerrado corretamente.
  if (lib.currentTurnCorrupt(root)) {
    process.stderr.write(
      'TURN RECEIPT GATE: runtime/current_turn.json existe mas está ILEGÍVEL/corrompido. ' +
      'Não é possível provar que não havia um turno estratégico pendente. Fail-closed (exit 2). ' +
      'Restaure/regenere o current_turn.json (ou registre o Turn Receipt do turno em curso) antes de encerrar.\n'
    );
    process.exit(2);
  }
  const turn = lib.readCurrentTurn(root);
  // Sem turno, ou turno não-estratégico (inclui nochange => requires_update=false): passa.
  if (!turn || turn.requires_update !== true) {
    process.exit(0);
  }

  // Receipt do turn_id encontrado nos arquivos canônicos => trabalho provado: passa.
  const receipt = lib.findReceipt(root, turn.turn_id);
  if (receipt) {
    turn.status = 'recorded';
    turn.receipt_file = receipt.file;
    lib.writeCurrentTurn(root, turn);
    process.exit(0);
  }

  // Sem receipt. mtime é apenas SINAL AUXILIAR — nunca prova suficiente.
  const since = typeof turn.timestamp_ms === 'number'
    ? turn.timestamp_ms
    : (Date.parse(turn.timestamp || '') || 0);
  const touched = lib.anyCanonUpdatedAfter(root, since);
  const auxLine = touched
    ? 'Sinal auxiliar: "' + touched + '" foi tocado após o prompt, mas isso NÃO basta — falta o Turn Receipt do turn_id.\n'
    : '';

  const id = turn.turn_id || '(sem id)';
  const sug = turn.suggestion && turn.suggestion !== 'likely_exploratory' ? turn.suggestion : 'estratégico';
  const attempts = typeof turn.recovery_attempts === 'number' ? turn.recovery_attempts : 0;
  const cont = data.stop_hook_active ? ' (continuação após bloqueio anterior)' : '';

  if (attempts < lib.MAX_RECOVERY) {
    // Ainda dentro do orçamento de recuperação: bloqueia e instrui (fail-closed).
    turn.recovery_attempts = attempts + 1;
    turn.status = 'pending';
    lib.writeCurrentTurn(root, turn);
    process.stderr.write(
      'TURN RECEIPT GATE' + cont + ': turno ' + sug + ' (TURN_ID=' + id + ') sem Turn Receipt.\n' +
      auxLine +
      'Você (Claude) deve, AGORA, antes de encerrar: (1) atualizar os arquivos canônicos certos (AUTO CAPTURE MODE) e (2) registrar um Turn Receipt citando TURN_ID=' + id + ' em .strategy-anchor/state/CONTEXT_LEDGER.md (ou audits/AUDIT_LOG.md). Formato em system/ANCHOR_LOOP.md.\n' +
      'Se foi realmente só exploração (sem decisão/hipótese/evidência/mudança/ação), rode node .strategy-anchor/hooks/nochange.js para registrar o turno como sem-mudança. NÃO peça comando manual ao usuário.\n'
    );
    process.exit(2);
  }

  // Recovery esgotado: NÃO fingir sucesso, NÃO entrar em loop infinito.
  // Registra BREACH determinístico (poison fail-closed) e para com motivo explícito.
  turn.recovery_attempts = attempts + 1;
  turn.status = 'failed';
  lib.writeCurrentTurn(root, turn);
  const breachOk = lib.appendBreach(root, turn);
  if (!breachOk) {
    // Não conseguimos persistir a prova (BREACH). NÃO declarar parada limpa — seria
    // fingir sucesso sem o poison fail-closed no disco. Mantém o bloqueio (exit 2).
    process.stderr.write(
      'TURN RECEIPT GATE: recovery esgotado e NÃO foi possível gravar o BREACH em audits/AUDIT_LOG.md ' +
      '(TURN_ID=' + id + '). Mantendo FAIL-CLOSED (exit 2). Verifique permissão de escrita em .strategy-anchor/audits/ ' +
      'e registre o Turn Receipt do turn_id.\n'
    );
    process.exit(2);
  }
  process.stdout.write(JSON.stringify({
    continue: false,
    stopReason:
      'TURN RECEIPT GATE — BREACH: turno ' + sug + ' (TURN_ID=' + id + ') foi encerrado SEM Turn Receipt após ' +
      lib.MAX_RECOVERY + ' tentativas de recuperação. Registrado BREACH em audits/AUDIT_LOG.md; o anchor-doctor fica FAIL-CLOSED até alguém escrever o Turn Receipt do turn_id. Nada foi dado como concluído.',
  }));
  process.exit(0);
} catch (e) {
  // Erro inesperado do próprio hook. Best-effort FAIL-CLOSED: se ainda é possível
  // provar que há um turno estratégico sem Turn Receipt, NÃO libere — bloqueie.
  try {
    const r2 = lib.projectRoot();
    const t2 = lib.readCurrentTurn(r2);
    if (t2 && t2.requires_update === true &&
        t2.status !== 'recorded' && t2.status !== 'nochange' &&
        !lib.findReceipt(r2, t2.turn_id)) {
      process.stderr.write(
        'TURN RECEIPT GATE: erro inesperado no Stop hook E turno estratégico sem Turn Receipt ' +
        '(TURN_ID=' + (t2.turn_id || '(sem id)') + '). Fail-closed (exit 2).\n'
      );
      process.exit(2);
    }
  } catch (e2) {}
}
process.exit(0);
