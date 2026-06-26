# FIXES APPLIED — Strategy Anchor OS

**Data:** 2026-06-26
Correções aplicadas após as 10 auditorias Claude + 10 críticas Codex, com revalidação. Cada item lista o arquivo e o que mudou.

## Validador (`templates/.strategy-anchor/tests/validate.js`)
Endurecido de validador "de forma" para validador fail-closed com consistência cruzada:

1. **NEXT_ACTIONS:** exige item pendente real `- [ ]` na seção `## Agora` (era frouxo). FAIL se a fila não tem próximo passo.
2. **HYPOTHESES Status:** regex `[ \t]*` (não `\s*`) para não engolir a quebra de linha; valor vazio = FAIL.
3. **Status inválido = FAIL (não WARN):** hipótese com status fora de `aberta/em teste/confirmada/rejeitada` e decisão fora de `proposed/accepted/superseded/rejected` agora falham fechado.
4. **PHASE regex ancorada por linha:** `^\s*PHASE:\s*(\d+)\s*$` rejeita `OLD_PHASE: 0`, `PHASE: 10abc`, menções em texto.
5. **Cross-check REJECTED:** toda hipótese `rejeitada` precisa constar como id de tabela em `REJECTED.md`.
6. **Consistência de fase:** número em `STATE.md > Current Phase` deve bater com `CURRENT_PHASE.md`.
7. **ADR de decisão accepted:** o ADR precisa ter `Status: accepted` E pertencer àquela decisão (`**Decisão:** D-n`).
8. **Problem/Mandate fora da Fase 0:** vazio ou placeholder (`(preencher`, `a definir`, `TODO`, `<...>`) = FAIL.
9. **Superseded com sucessora:** decisão `superseded` precisa nomear uma sucessora existente no log.

## Hooks (`templates/.strategy-anchor/hooks/`)
- `_lib.js`: caminho `state/../execution/...` simplificado para `execution/NEXT_ACTIONS.md`.
- `_lib.js` `runDoctor`: anchor-doctor AUSENTE agora retorna exit 2 (FAIL-CLOSED) — antes virava "OK" silencioso.
- `_lib.js` `buildContext`: passa a injetar o resumo do `HANDOFF.md` (opção `includeHandoff`).
- `session_start.js`: liga `includeHandoff` (sessão nova recebe o último handoff).
- `user_prompt_submit.js`: liga `includeDoctor` — estado FAIL-CLOSED fica visível ANTES da resposta, não só no Stop.

## Instalador (`install-strategy-anchor.js`)
- **`mergeSettings`:** era `Object.assign({}, cur.hooks, srcJson.hooks)`, que substituía arrays de hooks por evento e **apagava os hooks do usuário**. Agora faz merge por evento, concatenando os hooks existentes com os nossos sem duplicar. `permissions` e outras chaves do usuário são preservadas.
- `JSON.parse` do template de settings agora tem try/catch.

## Documentação do sistema
- `OPERATING_RULES.md`: enum de Status de hipótese corrigido de `HOLDING/WEAKENED/INVALIDATED/PROMOTED` (inglês) para `aberta/em teste/confirmada/rejeitada` (bate com validador e templates).
- `PHASES.md`: mesmo enum corrigido; referências de comando inexistentes trocadas (`/anchor-hypothesis`→`/anchor-hypo`, `/anchor-audit`→`/anchor-status`, `/anchor-close`→`/anchor-handoff`); Fase 3 com "Ação recomendada" (não tem slash command dedicado).
- `METHOD.md`: agora descreve honestamente qual hook bloqueia (Stop, exit 2) vs qual só alerta (SessionStart/UserPromptSubmit).
- `STATE.md` (seed): "Fase 0 -> 2" corrigido para avançar à Fase 1 (consistência com CURRENT_PHASE).

## Comandos (`templates/.claude/commands/`)
- `anchor-load.md`: lê `CONTEXT_LEDGER.md`; roda o validador antes de resumir; **para (fail-closed) se um arquivo canônico estiver ausente** em vez de reconstruir estado parcial.
- `anchor-hypo.md`: registrar em `RULES.md` quando hipótese vira verdade operacional passou de "considere" para obrigatório.
- `anchor-decide.md`: deixa explícito que o corpo do ADR aceito é imutável; a mudança de ideia vive no ADR novo.

## Segurança / repo público
- `.gitignore`: passa a ignorar `validation/codex_outputs/` inteiro (`.txt` e `.err` — os `.err` continham metadados de sessão/MCP), `codex_prompts/` e `codex_runner.log`.

## Revalidação (tudo verde)
- `validate.js` no template: **exit 0**.
- Instalação limpa nova: **exit 0**, validador embarcado idêntico ao template.
- Testes negativos confirmados FAIL-CLOSED (exit 2): status de hipótese inválido, `OLD_PHASE`, status de decisão inválido, divergência de fase, rejeitada ausente do REJECTED, Problem placeholder na fase 7, superseded sem sucessora.
- Merge de settings preserva hook do usuário + `permissions`; reinstalar é idempotente (sem duplicar hooks).
