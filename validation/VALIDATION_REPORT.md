# VALIDATION REPORT — Strategy Anchor OS (repo do método)

**Data:** 2026-06-26
**Iteração:** 1 (build → validação multiagente → correções → revalidação).
**Iteração:** 2 (2026-06-25 — adição do Turn Update Gate, revalidado).
**Iteração:** 3 (2026-06-25 — AUTO CAPTURE MODE, revalidado).
**Iteração:** 4 (2026-06-25 — Turn Receipt Contract + Long Context Torture Test, revalidado).

## Resultado
**PASS.** Pronto para versionar no GitHub.

## Iteração 4 — Turn Receipt Contract + Long Context Torture Test (2026-06-25)
Fechou o furo do bypass: `if (stop_hook_active) process.exit(0)` deixava sessão longa / loop de Stop liberar o turno sem prova de registro. Agora o gate exige um **Turn Receipt** ligado a um `turn_id` único — não depende da boa vontade do LLM.
- `UserPromptSubmit` gera `turn_id` e injeta a diretiva `TURN_ID=<id>`; `current_turn.json` ganha `recovery_attempts`/`status`.
- `Stop` reescrito: receipt ausente → exit 2 (auto-correção) até `MAX_RECOVERY`; esgotado → `BREACH turno <id>` no AUDIT_LOG + `{"continue":false}` (parada explícita, nunca exit 0 silencioso). **mtime não satisfaz o gate.**
- `validate.js` seção 13b: BREACH sem receipt = FAIL-CLOSED permanente (a dívida persiste entre janelas; só o receipt resolve).
- **Long Context Torture Suite** (automáticos + manuais): `test_large_prompt_hook` (9), `test_stop_recovery_gate` (24), `test_turn_receipt_gate` (3), `test_multi_turn_natural_language` (26), `cold_resume_setup`+`expected_recall.json`+`test_cold_resume_subject.md` (manual), `test_context_poisoning_subject.md` (manual).
- Pesquisa Perplexity registrada em `research/raw/stop_hook_fail_closed.md`.
- **Hardening pós-Codex (6 passes de revisão cética, veredito final PASS):** fechados todos os furos lógicos alcançáveis — escapar trocando de prompt (flush + durabilidade do BREACH), `nochange` como bypass, token fraco auto-satisfazendo o recibo, e a classe de "corromper/adulterar/tornar ilegível o `current_turn.json` para apagar a dívida". Detalhe e cenários de regressão A–N em `FIXES_APPLIED.md`.

Revalidação iteração 4 + hardening (tudo verde): instalação limpa exit 0; suite automática **72 checks, 0 FAIL**; install fica pristina (doctor exit 0) após a suite. Resposta à pergunta de stress ("ainda passa sem registrar após sessão longa / `stop_hook_active`?"): **não** — o único caminho de saída é escrever o Turn Receipt; só restam limites fundamentais documentados (recall heurístico, suficiência semântica, adulteração de arquivo bem-formado por ator com escrita).

## Iteração 3 — AUTO CAPTURE MODE (2026-06-25)
O fluxo padrão deixa de depender de o usuário lembrar slash command. O agente detecta na conversa natural (decisão/hipótese/evidência/mudança de direção/ação) e registra nos arquivos canônicos sozinho; os comandos `/anchor-*` viram overrides manuais.
- `UserPromptSubmit` injeta o bloco AUTO CAPTURE MODE + sugestão heurística do turno e grava `runtime/current_turn.json` com `suggestion`/`requires_update`.
- `Stop` (Turn Update Gate) agora fala com o Claude: retome e atualize os arquivos automaticamente, sem pedir comando manual ao usuário.
- `validate.js` seção 14: doc-obligation check fail-closed — nenhuma doc pode dizer que slash command de registro é obrigatório (sem contexto de override).
- `tests/test_auto_capture.js`: 4 casos do classificador + doc-check positivo/negativo (7 PASS).
- Codex review (read-only) "ainda depende de lembrar slash command?": 3 vazamentos apontados e corrigidos; seção 14 ampliada para imperativos "use/rode /anchor-…".

Revalidação iteração 3 (tudo verde): template doctor exit 0; instalação limpa exit 0; `test_turn_gate.js` 2 PASS; `test_auto_capture.js` 7 PASS.

## Iteração 2 — Turn Update Gate (2026-06-25)
Trava determinística de DISCIPLINA POR TURNO, complementar ao anchor-doctor (que valida ESTADO).
- `UserPromptSubmit` grava `runtime/current_turn.json` com classificação heurística (`requires_update`).
- `Stop` falha fechado (exit 2) se o turno é estratégico e nenhum arquivo canônico foi tocado após o timestamp do prompt.
- `/anchor-nochange` + `hooks/nochange.js`: válvula para turnos legitimamente sem mudança (libera o gate + rastro em AUDIT_LOG).
- `validate.js`: só WARN se o gate ficar pendente >24h (o bloqueio é no Stop).

Revalidação (tudo verde):
- template doctor: exit 0; instalação limpa: exit 0.
- `tests/test_turn_gate.js`: negativo exit 2, positivo exit 0 (2 PASS / 0 FAIL).
- Fluxo end-to-end real: prompt estratégico → Stop exit 2; prompt exploratório → Stop exit 0; `/anchor-nochange` libera (exit 0).
- Compatibilidade do instalador preservada: idempotente, hooks do usuário + `permissions` intactos, sem duplicar hooks.

## O que rodou
- anchor-doctor no template e em instalação limpa: exit 0.
- 10 auditorias Claude (subagentes) + 10 críticas Codex CLI (read-only).
- Teste real em pasta descartável (cenário "Produto DOC", Fase 7).
- 7 testes negativos confirmando fail-closed (exit 2).

## Artefatos
- `MULTI_AGENT_VALIDATION.md` — consolidado das 4 camadas.
- `CODEX_REVIEW_SUMMARY.md` — as 10 críticas Codex + o que virou correção.
- `FIXES_APPLIED.md` — diff conceitual de cada correção, por arquivo.
- `DISPOSABLE_TEST_REPORT.md` — teste end-to-end + 9 perguntas de recall.
- `environment_report.md` — diagnóstico do ambiente.
- Saídas brutas (Codex/Claude): locais, ignoradas pelo git.

## Pendências críticas abertas
Nenhuma.

## Lacunas aceitas para v1
Suficiência semântica, Recall Contract determinístico e hardening de symlink no instalador — documentadas em `MULTI_AGENT_VALIDATION.md` e coerentes com o que `METHOD.md` declara que não promete.

## Próxima iteração (se houver)
Transformar parte do recall semântico em invariantes (Problem/Mandate já virou; candidatos: estrutura mínima de ADR, evidência ligada a research, sincronização HANDOFF↔CURRENT_PHASE↔NEXT_ACTIONS).
