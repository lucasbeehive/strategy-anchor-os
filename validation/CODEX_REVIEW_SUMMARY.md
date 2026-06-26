# CODEX REVIEW SUMMARY — Strategy Anchor OS

**Data:** 2026-06-26
**Avaliador externo:** Codex CLI (`codex exec -s read-only --skip-git-repo-check`), 10 críticas independentes read-only.
**Runner:** `validation/run_codex_review.sh` (saídas brutas em `validation/codex_outputs/`, ignoradas pelo git).

> Codex foi instruído a NÃO editar nada — só apontar defeitos com `arquivo:linha` e severidade. As 10 críticas cobrem ângulos diferentes do mesmo sistema, para reduzir ponto cego de um único revisor.

## As 10 frentes
| # | Frente | Foco | Veredito |
|---|---|---|---|
| 01 | validator | falsos-negativos no fail-closed | achados fortes (status inválido = warn, arquivos vazios passam) |
| 02 | installer | perda de dado, idempotência, merge de settings | achado crítico: `Object.assign` destruía hooks do usuário |
| 03 | hooks | shape do settings.json, injeção de contexto, loop | shape OK; achado: doctor ausente virava "OK" |
| 04 | fail-closed | regras afirmadas mas não fiscalizadas | confirmou que meus cross-checks já existiam; apontou lacunas residuais |
| 05 | template-consistency | seeds passam no validador? | PASS — sem divergência |
| 06 | commands | comandos violam regra dura? | achados em wording (load fail-closed, RULES obrigatório) |
| 07 | phases | referências de comando existem? | PASS — todas as refs `/anchor-*` válidas após correção |
| 08 | recall | as 9 perguntas são recuperáveis? | happy path PASS; recall não é fail-closed semântico |
| 09 | security | injeção, traversal, segredos no repo público | achado crítico: `.err` com metadados não cobertos pelo `.gitignore` |
| 10 | method | coerência decide-vs-validate | desenho coerente; "fala como se provasse mais do que prova" |

## Achados que viraram correção (ver FIXES_APPLIED.md)
- **02/instalador:** merge de `.claude/settings.json` por evento, preservando hooks do usuário (era `Object.assign` destrutivo).
- **01/validator:** Status inválido de hipótese e de decisão agora é **FAIL** (era WARN) — fail-closed de verdade.
- **01/validator:** regex de `PHASE:` ancorada por linha (rejeita `OLD_PHASE:`, `10abc`).
- **04/validator:** cross-checks REJECTED.md, fase STATE×CURRENT, ADR-Status, dono do ADR, sucessora de superseded, Problem/Mandate não-placeholder fora da Fase 0.
- **03/hooks:** anchor-doctor ausente agora conta como FAIL (exit 2), não "OK".
- **08/hooks:** SessionStart injeta o HANDOFF; UserPromptSubmit injeta o anchor-doctor.
- **06/commands:** `anchor-load` falha fechado em arquivo ausente; `anchor-hypo` torna RULES obrigatório; `anchor-decide` deixa explícita a imutabilidade do ADR aceito.
- **09/segurança:** `.gitignore` passa a cobrir `validation/codex_outputs/` inteiro (`.txt` e `.err`) + `codex_runner.log` + `codex_prompts/`.
- **10/método:** METHOD.md agora é honesto sobre qual hook bloqueia (Stop) vs alerta (SessionStart/UserPromptSubmit).

## Lacunas conhecidas e ACEITAS para v1 (não corrigidas de propósito)
Estas são melhorias reais, mas fora do escopo "guardrail + auditoria" do v1. Documentadas para honestidade (Risco 5 do Codex 10):
- O validador prova **forma e consistência estrutural**, não **suficiência semântica**. Um ADR pode existir e ser fraco; uma evidência pode ser texto solto. Revisão humana continua necessária.
- "Recall Contract" determinístico das 9 perguntas (Codex 08) não foi implementado — o recall é garantido por instrução de comando + estrutura, não por invariante de máquina.
- Hardening de symlink/junction containment e de "executável preexistente no destino" no instalador (Codex 09 P1): o instalador roda na máquina do próprio usuário, numa pasta que ele escolheu; tratado como risco aceito, não como vetor realista para uso pessoal.

## Conclusão
Nenhum achado bloqueante permaneceu aberto. Os críticos de fail-closed e de segurança-para-repo-público foram corrigidos e revalidados (ver FIXES_APPLIED.md e os testes negativos). As lacunas remanescentes são de profundidade semântica, coerentes com o que o METHOD.md já declara que NÃO promete.
