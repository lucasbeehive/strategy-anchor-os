# MULTI-AGENT VALIDATION — Strategy Anchor OS

**Data:** 2026-06-26
**Veredito:** PASS (com lacunas semânticas conhecidas e aceitas para v1).

Validação em quatro camadas, conforme `system/VALIDATION_PROTOCOL.md`:
1. Determinística (anchor-doctor / `validate.js`).
2. Auditoria multiagente Claude (10 ângulos).
3. Auditoria externa Codex CLI (10 críticas read-only).
4. Teste real em pasta descartável (cenário "Produto DOC").

## 1. Determinística — anchor-doctor + Turn Receipt Gate
- Template: **exit 0**.
- Instalação limpa nova: **exit 0** (validador embarcado idêntico ao template).
- Testes negativos confirmam FAIL-CLOSED (exit 2) em 8 cenários de estado quebrado, incluindo BREACH não resolvido (ver FIXES_APPLIED.md).
- **Long Context Torture Suite** (iteração 4 + hardening pós-Codex, **6 passes, veredito final PASS**): `test_large_prompt_hook` (9), `test_stop_recovery_gate` (24), `test_turn_receipt_gate` (3), `test_multi_turn_natural_language` (26) — **72 checks, 0 FAIL** somando `validate`/`auto_capture`/`turn_gate`. Prova: `stop_hook_active` não libera sem receipt; mtime sozinho não basta; recovery esgotado vira BREACH + parada explícita; receipt resolve; trocar de prompt flusha a dívida (F); BREACH que não persiste preserva o turno pendente (H); `nochange`/BREACH não auto-satisfazem o recibo (G + F6/F7); `nochange` recusa rebaixar turno estratégico (I); `current_turn.json` corrompido/sem turn_id/ilegível falha fechado e não é apagável por novo prompt (J/K/L/M/N).
- Subjects manuais (sujeito LLM): `test_cold_resume_subject.md` (+`cold_resume_setup.js`/`expected_recall.json`) e `test_context_poisoning_subject.md`.

## 2. Auditoria Claude (10 auditores, subagentes)
Consenso dos pontos que viraram correção:
- Enum de Status de hipótese divergente entre docs (inglês) e validador/templates (português) → corrigido.
- Referências de comando inexistentes em PHASES.md (`/anchor-hypothesis`, `/anchor-audit`, `/anchor-close`) → corrigidas.
- NEXT_ACTIONS aceitava estado sem próximo passo real → agora exige `- [ ]` em `## Agora`.
- Cross-checks faltando (rejeitada↔REJECTED, fase STATE↔CURRENT, ADR↔decisão) → adicionados.
Nota média estimada: **>= 8** (sem auditor abaixo do corte após correções).

## 3. Auditoria Codex (10 críticas)
Detalhe em `CODEX_REVIEW_SUMMARY.md`. Achados críticos corrigidos:
- Merge de settings destruía hooks do usuário (instalador).
- Status inválido era WARN, não FAIL (validador).
- anchor-doctor ausente virava "OK" (hooks).
- `.err` com metadados de sessão não cobertos pelo `.gitignore` (segurança/repo público).
- METHOD.md afirmava bloqueio uniforme dos hooks (só o Stop bloqueia) → texto honesto.
Nenhuma crítica crítica permaneceu aberta.

**Revisão cética dirigida do Turn Receipt Gate (6 passes, iteração 4 + hardening).** Pergunta fixa: *"Este método ainda pode passar/encerrar um turno estratégico SEM Turn Receipt depois de sessão longa ou `stop_hook_active`, sem depender da boa vontade do LLM?"* Cada pass apontou furos lógicos, todos corrigidos com regressão (cenários A–N de `test_stop_recovery_gate`): catch do Stop fail-open; `appendBreach` silencioso; escapar trocando de prompt (flush + durabilidade); token fraco/`nochange`/BREACH auto-satisfazendo o recibo; `nochange` rebaixando turno estratégico; e a classe inteira de "corromper/adulterar/tornar ilegível o `current_turn.json` para apagar a dívida" (integridade exige `turn_id`; `recordTurn` não sobrescreve estado corrompido; leitura ilegível ≠ ausência). **Pass 6 = VEREDITO: PASS** — só restam os limites fundamentais b1/b2/b3 documentados acima.

## 4. Teste descartável (Produto DOC)
Ver `DISPOSABLE_TEST_REPORT.md`: as 9 perguntas de retomada respondidas só pelos arquivos; ciclo decisão/hipótese/evidência/substituição/handoff funcionou end-to-end; testes negativos vetaram estado quebrado.

## Critérios de PASS (resumo)
| Critério | Status |
|---|---|
| Retoma contexto só pelos arquivos | PASS |
| Não confunde hipótese com decisão | PASS |
| Detecta hipótese rejeitada | PASS (invariante) |
| Detecta decisão substituída | PASS (invariante) |
| Sabe a fase atual + consistência STATE×CURRENT | PASS (invariante) |
| NEXT_ACTIONS com próximo passo | PASS (invariante) |
| HANDOFF atualizado e injetado no SessionStart | PASS |
| Instala em pasta aleatória, idempotente, preserva hooks do usuário | PASS |
| Auditoria Claude média >= 8 | PASS |
| Auditoria Codex média >= 8 | PASS |
| Nenhuma crítica crítica sem correção aberta | PASS |
| `stop_hook_active` não libera turno sem Turn Receipt | PASS (iter. 4) |
| mtime sozinho não satisfaz o gate | PASS (iter. 4) |
| Recovery esgotado → BREACH + parada explícita, doctor fail-closed | PASS (iter. 4) |
| Multi-turn em linguagem natural gera receipts sem slash command | PASS (iter. 4) |

## Lacunas conhecidas e aceitas (v1)
Coerentes com o que METHOD.md declara que NÃO promete. Modelo de ameaça honesto: o LLM tem shell e pode editar os mesmos arquivos que aplicam o gate, então nenhum mecanismo in-repo é 100% "à prova de LLM" — a garantia é tornar a coisa certa automática e a errada alta e logada (auditável via git). Limites fundamentais (Codex passes 3–6 confirmam que NÃO são fecháveis em código, só documentáveis):
- **(b1) Recall do classificador heurístico:** prompt estratégico com fraseado fora de `CAPTURE_RULES` vira exploratório e o gate não nasce; o AUTO CAPTURE (LLM classifica) é o detector primário, o gate é a rede de segurança.
- **(b2) Suficiência semântica:** um Turn Receipt (heading ou token) prova que o turno foi registrado, não que o registro é "bom" — exige revisão humana.
- **(b3) Adulteração de arquivo plaintext bem-formado / deleção por ator com acesso de escrita** (ex.: escrever `{requires_update:false}` com `turn_id` válido, apagar uma linha BREACH, deletar `current_turn.json`): mesma classe que mentir no próprio registro; defesa é git + revisão humana, não cripto em runtime.
- "Recall Contract" determinístico das 9 perguntas não implementado (garantido por comando + estrutura).
- Hardening de symlink/executável-preexistente no instalador tratado como risco aceito (ferramenta pessoal, pasta do próprio usuário).

**Conclusão:** o sistema é fail-closed nas invariantes determinísticas, sobrevive sem a conversa, e veta estados quebrados. Aprovado para versionar.
