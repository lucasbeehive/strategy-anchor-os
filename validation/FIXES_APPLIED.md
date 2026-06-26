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

## Iteração 2 — Turn Update Gate (2026-06-25)
Nova trava determinística de disciplina por turno (o anchor-doctor valida estado; o gate valida que um turno estratégico produziu atualização). Fecha a lacuna: agente responde algo estratégico sem registrar e o doctor passa porque o estado anterior ainda fecha.

- `hooks/_lib.js`: novas funções `classifyPrompt` (heurística de sinais estratégicos, normalizando acentos), `recordTurn` (grava `runtime/current_turn.json` com timestamp/hash/resumo/classificação), `readCurrentTurn`, `anyCanonUpdatedAfter` (compara mtime dos 13 canônicos + `adr/*.md` contra o timestamp do prompt), e a lista `CANON_FOR_GATE`.
- `hooks/user_prompt_submit.js`: passa a ler o `prompt` do stdin JSON e chamar `recordTurn` (abre o gate). Mantém a injeção de contexto + doctor. Fail-soft.
- `hooks/stop.js`: após o check do doctor, adiciona o gate — se `requires_update=true` e nenhum canônico foi tocado após o timestamp, exit 2 com a mensagem do TURN UPDATE GATE. Loop guard (`stop_hook_active`) preservado.
- `hooks/nochange.js` (novo): marca `current_turn.json` com `requires_update=false` + motivo e registra o turno em `audits/AUDIT_LOG.md`. Backing do comando.
- `.claude/commands/anchor-nochange.md` (novo): comando para turnos legitimamente exploratórios; proíbe uso para decisão/hipótese/evidência/mudança de direção.
- `tests/validate.js`: seção 13 (WARN-only) — avisa se `current_turn.json` ficou `requires_update=true` há >24h. Nunca FAIL aqui; JSON inválido vira WARN.
- `tests/test_turn_gate.js` (novo): teste negativo (Stop exit 2) e positivo (Stop exit 0) rodando o hook real contra uma instalação.
- `runtime/README.md` (novo): documenta que `runtime/` é estado efêmero, não canônico.
- `.gitignore`: ignora `**/runtime/current_turn.json` (runtime, não versionar).
- Docs: METHOD, ANCHOR_LOOP, OPERATING_RULES (regras 25-30), VALIDATION_PROTOCOL, README e CLAUDE.md atualizados explicando doctor (estado) vs gate (disciplina por turno) e que o Stop agora bloqueia nos dois casos.

Não quebra o instalador: os arquivos novos entram pelo walk normal; nenhum hook do usuário é sobrescrito; reinstalar continua idempotente.

## Iteração 3 — AUTO CAPTURE MODE (2026-06-25)
O usuário (não-técnico) não quer operar o método via slash command ("vou esquecer"). O fluxo principal passa a ser captura automática: o agente detecta na conversa natural se é decisão / hipótese / evidência / mudança de direção / ação e registra nos arquivos certos sozinho. Slash commands viram overrides manuais / emergência.

- `hooks/_lib.js`: substituído `classifyPrompt` por classificador baseado em categorias (`CAPTURE_RULES` em ordem de prioridade: direction_change > decision > evidence > hypothesis > action). Palavras de TÓPICO (produto/marketing/estratégia) NÃO disparam mais o gate sozinhas — só frases de INTENÇÃO. `recordTurn` grava `suggestion`/`signals`/`requires_update`. `buildContext` injeta o bloco "AUTO CAPTURE MODE" com a sugestão heurística do turno e o mapa de arquivos-alvo (`CAPTURE_HINTS`).
- `hooks/user_prompt_submit.js`: passa `captureSuggestion` (a sugestão do turno) para o contexto injetado.
- `hooks/stop.js`: mensagem do gate reescrita para falar com o CLAUDE (não com o usuário): "Você (Claude) deve retomar a resposta e atualizar automaticamente os arquivos canônicos apropriados (AUTO CAPTURE MODE). Não peça para o usuário rodar comando manual."
- `tests/validate.js` (seção 14, nova): doc-obligation check — FAIL-CLOSED se uma doc (system/*.md, CLAUDE.md, .claude/commands/*.md, .strategy-anchor/commands/*.md) disser, por linha, que um slash command de registro (`/anchor-decide|hypo|hypothesis|research`) é OBRIGATÓRIO (inclui imperativos "use/rode /anchor-…") SEM contexto de override/opcional/atalho/manual. Trata negações ("nenhum é obrigatório", "NUNCA peça para rodar") como exceção.
- `tests/test_auto_capture.js` (novo): 4 casos do classificador (decisão/hipótese/mudança-de-direção/exploratória) + doc-check positivo (docs reais passam) e negativo (doc obrigando comando → exit 2).
- Docs reescritas para auto-capture-first: `CLAUDE.md` (bloco AUTO CAPTURE MODE como fluxo padrão + gatilhos), `system/{METHOD,ANCHOR_LOOP,OPERATING_RULES (regras 31-33),PHASES}.md`, `README.md`, e `.claude/commands/{anchor-decide,anchor-hypo,anchor-research}.md` + `.strategy-anchor/commands/README.md` (todos marcados como override opcional).
- Codex review (read-only) focado em "ainda depende de lembrar slash command?": apontou 3 vazamentos (anchor-research.md, anchor-hypo.md, CLAUDE.md fim-de-sessão) — todos reescritos; seção 14 ampliada para pegar imperativos "use/rode /anchor-…".

Revalidação iteração 3 (tudo verde): template doctor exit 0; instalação limpa exit 0; `test_turn_gate.js` 2 PASS; `test_auto_capture.js` 7 PASS; UserPromptSubmit injeta AUTO CAPTURE + sugestão e grava `current_turn.json` corretamente.

## Revalidação (tudo verde)
- `validate.js` no template: **exit 0**.
- Instalação limpa nova: **exit 0**, validador embarcado idêntico ao template.
- Testes negativos confirmados FAIL-CLOSED (exit 2): status de hipótese inválido, `OLD_PHASE`, status de decisão inválido, divergência de fase, rejeitada ausente do REJECTED, Problem placeholder na fase 7, superseded sem sucessora.
- Merge de settings preserva hook do usuário + `permissions`; reinstalar é idempotente (sem duplicar hooks).
