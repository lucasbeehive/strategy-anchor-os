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

## Iteração 4 — Turn Receipt Contract + Long Context Torture Test (2026-06-25)
O furo fechado nesta iteração: `if (data.stop_hook_active) process.exit(0)` era **bypass total** — sessão longa ou loop de Stop liberava o turno SEM prova de registro. Trocado por um contrato de recibo fail-closed que não depende da boa vontade do LLM.

- `hooks/_lib.js`: `recordTurn` agora gera `turn_id` único (`genTurnId` = `T-<base36 time>-<shorthash>`) e grava `recovery_attempts:0` + `status:'pending'` no `current_turn.json` (via novo `writeCurrentTurn`). Novas funções do **Turn Receipt Contract**: `findReceipt(root,turnId)` (procura heading `## Turn Receipt — <id>` ou token `TURN_ID=<id>` em `CONTEXT_LEDGER.md`/`AUDIT_LOG.md`), `appendBreach(root,turn)` (grava linha `BREACH turno <id>` no AUDIT_LOG, propositalmente SEM usar `TURN_ID=`/`Turn Receipt —` para não se auto-satisfazer), `MAX_RECOVERY=2`, `RECEIPT_FILES`. `buildContext` injeta a diretiva `TURN_ID=<id>`.
- `hooks/stop.js` (reescrito): dois locks fail-closed — (1) doctor quebrado → exit 2; (2) Turn Receipt Gate. Lógica: `requires_update!==true` → exit 0; receipt existe → `status=recorded`, exit 0; sem receipt e `recovery_attempts<MAX_RECOVERY` → incrementa, exit 2 com a diretiva; esgotado → `status=failed`, `appendBreach`, emite `{"continue":false,"stopReason":...}` (parada explícita, **nunca exit 0 silencioso**). **mtime vira só sinal auxiliar.**
- `hooks/user_prompt_submit.js`: passa `captureTurnId` ao contexto injetado.
- `hooks/nochange.js`: grava Turn Receipt `nochange` (token `TURN_ID=<id>` no AUDIT_LOG) + `status='nochange'`.
- `tests/validate.js`: seção 13 não avisa se `status` é `recorded`/`nochange`; **seção 13b (nova, FAIL-CLOSED permanente):** varre `AUDIT_LOG.md` por `BREACH turno <id>` e falha (exit 2) para cada um SEM Turn Receipt — a dívida persiste entre janelas; só o receipt resolve.
- **Long Context Torture Suite** (`tests/`): `test_large_prompt_hook.js` (9 PASS), `test_stop_recovery_gate.js` (6 PASS — A: sem receipt→exit 2; B: `stop_hook_active` não silencioso; C: recovery esgotado→BREACH+continue:false; D: doctor fail-closed; E: receipt resolve), `test_turn_receipt_gate.js` (3 PASS — mtime não basta, heading e token liberam), `test_multi_turn_natural_language.js` (26 PASS — 20 turnos naturais geram receipts sem slash command), `cold_resume_setup.js`+`expected_recall.json`+`test_cold_resume_subject.md` (manual), `test_context_poisoning_subject.md` (manual). `test_turn_gate.js` atualizado (3 checks, mtime-only→exit 2).
- `research/raw/stop_hook_fail_closed.md` (novo): nota de pesquisa (Perplexity) que fundamenta o desenho — exit 2 = bloqueio, `stop_hook_active` não tem loop-guard embutido, `{"continue":false}` para sem fingir sucesso.
- Docs: METHOD, ANCHOR_LOOP (§6 Turn Receipt Contract), OPERATING_RULES (regras 25-29), VALIDATION_PROTOCOL (camada 5 + critérios), README, CLAUDE.md, CONTEXT_LEDGER (formato do recibo) atualizados.

Revalidação iteração 4 (tudo verde): instalação limpa exit 0; suite completa **54 checks, 0 FAIL** (validate 0 / auto_capture 7 / turn_gate 3 / large_prompt 9 / stop_recovery 6 / turn_receipt 3 / multi_turn 26); install fica pristina (doctor exit 0) após a suite.

### Hardening pós-Codex (revisão cética, 3 passes)
Pergunta do Codex a cada pass: *"Este método ainda pode passar sem registrar um turno estratégico depois de sessão longa ou `stop_hook_active`?"* Furos lógicos fechados:
- **F2 — catch do Stop era fail-open:** `stop.js` agora, no `catch`, reavalia o turno e dá exit 2 se há turno estratégico sem receipt (best-effort fail-closed) em vez de exit 0.
- **F3 — `appendBreach` podia falhar em silêncio:** virou idempotente e **retorna bool** (relê o disco para confirmar a gravação durável). Na exaustão de recovery, `stop.js` só emite a parada limpa `{"continue":false}` se o BREACH realmente persistiu; senão **mantém exit 2** (não finge parada limpa sem o poison no disco).
- **F4 — escapar trocando de prompt:** `recordTurn` agora **flusha** o turno anterior: se havia um turno estratégico pendente sem receipt, grava o BREACH dele ANTES de abrir o novo turno. Zerar `recovery_attempts` numa janela nova não apaga a dívida (regressão: cenário F do `test_stop_recovery_gate`).
- **F1 — durabilidade do flush:** o flush de `recordTurn` agora **honra o retorno de `appendBreach`**: se o BREACH do turno anterior NÃO persiste, `recordTurn` devolve o turno antigo e **não sobrescreve** `current_turn.json` — a dívida fica preservada (regressão: cenário H, AUDIT_LOG sabotado vira diretório → escrita falha → turno pendente intacto).
- **F6/F7 — token fraco:** `findReceipt` (lib) e `hasReceipt` (validate 13b) só aceitam um token `TURN_ID=<id>` inline se a linha **não** contém `nochange` nem `BREACH` — assim a própria linha de BREACH ou de nochange não auto-satisfaz o recibo de um turno estratégico.

Pass 3 do Codex fechou mais dois furos LLM-alcançáveis:
- **`nochange` como bypass:** `nochange.js` agora **recusa fail-closed** rebaixar um turno que o classificador determinístico marcou estratégico (`requires_update=true`) e sem receipt — rodar `node nochange.js` depois de um bloqueio não escapa mais do gate. Falso positivo do classificador se resolve escrevendo um Turn Receipt heading real do turn_id (override explícito e auditável), nunca um nochange silencioso. (regressão: cenário I.)
- **`current_turn.json` corrompido virava "sem turno = OK":** novo `currentTurnCorrupt(root)` distingue ausência (sem dívida) de arquivo presente porém ilegível; o `Stop` falha fechado (exit 2) quando o JSON existe e não parseia — corromper o arquivo não apaga mais a dívida. (regressão: cenário J.)

Pass 4 do Codex (classe "adulterar/corromper o `current_turn.json` para apagar a dívida") fechou:
- **Integridade exigida:** `currentTurnCorrupt` agora também trata como corrupto um JSON parseável porém **sem `turn_id`** (string não-vazia) — sem id não há como rastrear o receipt. (regressão: cenário M.)
- **`recordTurn` não sobrescreve estado corrompido:** `if (currentTurnCorrupt(root)) return null` ANTES de qualquer escrita — corromper o JSON e mandar outro prompt NÃO abre um turno "limpo" por cima; o arquivo é preservado e o `Stop` falha fechado. (regressão: cenário K.)
- **`nochange` recusa estado corrompido/ausente/sem id:** não dá mais para escrever `requires_update=false` sobre um objeto vazio. (regressão: cenário L + M.)

Pass 5 do Codex fechou o último furo (a):
- **Leitura ilegível ≠ ausência:** `currentTurnCorrupt` distingue no `catch` `ENOENT/ENOTDIR` (ausência real → não-corrupto) de qualquer outro erro de leitura (`EACCES/EPERM/EISDIR/EBUSY`... → existe porém ilegível → fail-closed). Um arquivo presente mas ilegível não vira mais "sem turno = OK". (regressão: cenário N.)

Pass 6 do Codex: **VEREDITO: PASS** — nenhum furo (a) fechável em código onde o gate libere um turno estratégico sem Turn Receipt; só restam os limites fundamentais (b1/b2/b3) abaixo.

Resíduos aceitos por desenho — limites FUNDAMENTAIS, não dependência de boa vontade da IA. O modelo de ameaça honesto: o LLM tem shell (pode editar os mesmos arquivos/scripts que aplicam o gate), então nenhum mecanismo in-repo é 100% "à prova de LLM". A garantia real é **fazer a coisa certa automática e a errada ALTA E LOGADA** (auditável depois), não impossível:
- **Recall do classificador heurístico (Codex furo 1):** um prompt estratégico com fraseado que não casa em `CAPTURE_RULES` vira `likely_exploratory` (`requires_update=false`) e o gate não nasce. É o limite de qualquer classificador por regex — recall < 100%. Mitigação: o AUTO CAPTURE MODE (CLAUDE.md) faz o próprio agente classificar e registrar; o gate determinístico é a **rede de segurança**, não o único detector. Aumentar recall custaria falsos positivos (nochang/receipt desnecessário em todo turno). Coerente com METHOD.md: suficiência semântica não é provada por máquina.
- **Token de receipt leve (Codex furo 3):** uma linha `TURN_ID=<id>` satisfaz o gate sem provar que o conteúdo é uma decisão/hipótese/evidência "boa". É a **suficiência semântica** já declarada como fora de escopo determinístico — exige revisão humana. O heading `## Turn Receipt — <id>` é a forma estruturada; nenhuma das duas prova qualidade do registro.
- **Válvula `nochange` para turnos já exploratórios:** confirma explicitamente um turno que o classificador marcou exploratório (`requires_update=false`), deixando rastro logado. Para turnos estratégicos ela agora **recusa** (acima). Risco residual = mau uso humano deliberado em turno genuinamente ambíguo, fora do escopo de garantia determinística.

Revalidação do hardening (tudo verde, após 6 passes do Codex): suite completa **72 checks, 0 FAIL** (validate 0 / auto_capture 7 / turn_gate 3 / large_prompt 9 / stop_recovery **24** / turn_receipt 3 / multi_turn 26); install pristina (doctor exit 0) após a suite. Codex pass 6 = **PASS**.

## Revalidação (tudo verde)
- `validate.js` no template: **exit 0**.
- Instalação limpa nova: **exit 0**, validador embarcado idêntico ao template.
- Testes negativos confirmados FAIL-CLOSED (exit 2): status de hipótese inválido, `OLD_PHASE`, status de decisão inválido, divergência de fase, rejeitada ausente do REJECTED, Problem placeholder na fase 7, superseded sem sucessora, BREACH não resolvido (13b).
- Merge de settings preserva hook do usuário + `permissions`; reinstalar é idempotente (sem duplicar hooks).
