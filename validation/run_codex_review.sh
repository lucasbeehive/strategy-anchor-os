#!/usr/bin/env bash
# Roda as 10 críticas do Codex (read-only) sobre o Strategy Anchor OS.
set -u
REPO="/c/Users/LUCAS/Desktop/strategy-anchor-os"
PD="$REPO/validation/codex_prompts"
OD="$REPO/validation/codex_outputs"
mkdir -p "$PD" "$OD"

declare -a TITLES=(
"01-validator"
"02-installer"
"03-hooks"
"04-failclosed"
"05-template-consistency"
"06-commands"
"07-phases"
"08-recall"
"09-security"
"10-method"
)

declare -a PROMPTS=(
"Você é um revisor cético. Leia templates/.strategy-anchor/tests/validate.js (o 'anchor-doctor', validador determinístico fail-closed). Aponte defeitos concretos com arquivo:linha e severidade: (a) estados quebrados/vazios que passariam por engano (falso-negativo é o pior num fail-closed); (b) estados válidos que falhariam; (c) crashes em entrada malformada; (d) bugs de parsing (seções de STATE.md, PHASE regex, blocos de HYPOTHESES Status, índice de colunas do DECISION_LOG). Seja específico e cite linhas. Não edite nada."
"Revise install-strategy-anchor.js. Procure: perda de dado (sobrescrever sem backup), idempotência ao re-rodar sem --force, merge de .claude/settings.json que possa corromper config existente ou duplicar hooks, lógica de append no CLAUDE.md, --dry-run que escreva algo, e crashes (JSON.parse, templates ausente). Cite arquivo:linha e severidade. Não edite nada."
"Revise os hooks do Claude Code: templates/.claude/settings.json e templates/.strategy-anchor/hooks/*.js. Verifique: shape correto do settings.json por evento (SessionStart/UserPromptSubmit/PreCompact/Stop), forma de injeção de contexto (stdout vs hookSpecificOutput.additionalContext), stop.js evitando loop via stop_hook_active e exit 2, e o caminho estranho 'state/../execution/NEXT_ACTIONS.md' em _lib.js. Cite arquivo:linha e severidade. Não edite nada."
"Leia templates/.strategy-anchor/system/OPERATING_RULES.md (regras duras) e templates/.strategy-anchor/tests/validate.js. Liste lacunas de fiscalização: regras afirmadas mas NÃO checadas pelo validador, onde uma violação passaria silenciosa. Priorize: decisão accepted cujo ADR tem Status diferente; hipótese rejeitada que não está em REJECTED.md; fase em STATE.md divergente de CURRENT_PHASE.md. Para cada: a checagem determinística a adicionar. Não edite nada."
"Confira consistência entre validate.js e os arquivos canônicos seedados em templates/.strategy-anchor/. Os arquivos seed passariam no validador? Cheque os nomes EXATOS das seções de STATE.md vs REQUIRED_STATE_SECTIONS, formato de CURRENT_PHASE.md, blocos H- com Status, ordem das colunas do DECISION_LOG, e ADR-000 existindo para D-000 accepted. Aponte qualquer divergência com arquivo:linha. Não edite nada."
"Revise os 8 comandos em templates/.claude/commands/ contra as regras em templates/.strategy-anchor/system/OPERATING_RULES.md e PHASES.md. Procure: instrução que viole regra dura (editar ADR aceito, apagar hipótese rejeitada, promover hipótese a decisão sem ADR), referência a arquivo/comando inexistente, passos faltando que deixariam o workspace num estado que o validador rejeita, e se anchor-resume cobre as 9 perguntas. Cite arquivo e severidade. Não edite nada."
"Leia templates/.strategy-anchor/system/PHASES.md, ANCHOR_LOOP.md e os 8 comandos. As fases 0-10 têm todos os campos? As referências 'comando recomendado' apontam para comandos que existem (anchor-status/load/decide/hypo/research/phase/handoff/resume)? Há referência a /anchor-audit, /anchor-close ou /anchor-hypothesis que não existem? A numeração é consistente com o range 0-10 do validador? Cite arquivo:linha. Não edite nada."
"Avalie a promessa de recall: uma sessão nova lendo só .strategy-anchor/ consegue responder: (1) problema central, (2) fase atual e porquê, (3) decisões aceitas + ADR, (4) decisões substituídas, (5) hipóteses abertas/em teste, (6) rejeitadas e porquê, (7) regras vigentes, (8) próximo passo, (9) o que não esquecer? Olhe a estrutura seedada em templates/.strategy-anchor/. Onde um agente poderia deixar lacuna que o validador não pega? Para cada: melhoria concreta. Não edite nada."
"Auditoria de SEGURANÇA do repo (instalador Node + hooks que rodam na máquina do usuário). Procure: injeção de comando/caminho, uso de shell inseguro, qualquer operação destrutiva de arquivo (não deve haver), path traversal escrevendo fora do destino, e segredos/credenciais/.env hardcoded que não devem ir pro GitHub público. Confirme cobertura do .gitignore. Cite arquivo:linha e severidade. Liste arquivos que NÃO devem ser commitados. Não edite nada."
"Avalie a solidez do MÉTODO como um todo: leia templates/.strategy-anchor/system/METHOD.md, ANCHOR_LOOP.md, OPERATING_RULES.md, VALIDATION_PROTOCOL.md. O desenho 'decidir (LLM) vs validar (determinístico fail-closed)' é coerente? Há contradições internas, promessas que o sistema não cumpre, ou pontos onde o método se autoengana (acha que sabe o estado mas não prova pelos arquivos)? Aponte os 5 riscos mais sérios e como mitigar. Não edite nada."
)

for i in "${!TITLES[@]}"; do
  t="${TITLES[$i]}"
  echo "${PROMPTS[$i]}" > "$PD/$t.txt"
done

echo "PROMPTS_WRITTEN"
for i in "${!TITLES[@]}"; do
  t="${TITLES[$i]}"
  echo "=== running codex $t ==="
  codex exec -s read-only --skip-git-repo-check -C "$REPO" "$(cat "$PD/$t.txt")" < /dev/null > "$OD/$t.txt" 2>"$OD/$t.err"
  echo "done $t (exit $?)"
done
echo "ALL_CODEX_DONE"
