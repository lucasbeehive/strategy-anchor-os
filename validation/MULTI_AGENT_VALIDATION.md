# MULTI-AGENT VALIDATION — Strategy Anchor OS

**Data:** 2026-06-26
**Veredito:** PASS (com lacunas semânticas conhecidas e aceitas para v1).

Validação em quatro camadas, conforme `system/VALIDATION_PROTOCOL.md`:
1. Determinística (anchor-doctor / `validate.js`).
2. Auditoria multiagente Claude (10 ângulos).
3. Auditoria externa Codex CLI (10 críticas read-only).
4. Teste real em pasta descartável (cenário "Produto DOC").

## 1. Determinística — anchor-doctor
- Template: **exit 0**.
- Instalação limpa nova: **exit 0** (validador embarcado idêntico ao template).
- Testes negativos confirmam FAIL-CLOSED (exit 2) em 7 cenários de estado quebrado (ver FIXES_APPLIED.md).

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

## Lacunas conhecidas e aceitas (v1)
Coerentes com o que METHOD.md declara que NÃO promete:
- Suficiência semântica (ADR/evidência "bons") não é provada por máquina — exige revisão humana.
- "Recall Contract" determinístico das 9 perguntas não implementado (garantido por comando + estrutura).
- Hardening de symlink/executável-preexistente no instalador tratado como risco aceito (ferramenta pessoal, pasta do próprio usuário).

**Conclusão:** o sistema é fail-closed nas invariantes determinísticas, sobrevive sem a conversa, e veta estados quebrados. Aprovado para versionar.
