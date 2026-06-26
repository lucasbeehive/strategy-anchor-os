# Research Index — construção do Strategy Anchor OS

> Pesquisa de validação de arquitetura. Suficiente, não infinita. Cada item: tópico, origem, data, confiança, e o que decidiu.

| # | Tópico | Arquivo raw / origem | Data | Confiança | Decidiu o quê |
|---|---|---|---|---|---|
| R1 | Fail-closed / guardrails determinísticos para agentes | `raw/2026-06-25-failclosed-agent-guardrails.md` (Perplexity) | 2026-06-25 | ALTA | Separar decisão (LLM escreve) de validação (Node determinístico veta). Doctor fail-closed via exit code. |
| R2 | Mecânica de hooks do Claude Code (SessionStart/UserPromptSubmit/PreCompact/Stop) | `raw/2026-06-25-claude-code-hooks-mechanics.md` (Perplexity) | 2026-06-25 | ALTA | Hooks em Node, additionalContext para injetar loop+estado, exit 2 para bloquear, Stop advisory. |
| R3 | BMAD para trabalho não-código (brainstorm/research/brief) | Pesquisa prévia consolidada em `../../BMAD_VS_SPEC_KIT_STRATEGY.md` (Desktop) | 2026-06-25 | ALTA | BMAD/CIS como inspiração de fases de Discovery/Brainstorm/Research/Hypothesis; não copiar a máquina de dev. |
| R4 | Spec Kit como constitution/disciplina de fases | idem `BMAD_VS_SPEC_KIT_STRATEGY.md` | 2026-06-25 | ALTA | Usar só a ideia de Constitution + fases com checkpoint humano. Não virar framework de software. |
| R5 | Context engineering: CLAUDE.md curto, memory bank, ADR, STATE, rules/hypotheses/rejected, handoff | idem (subagente "improvisos da comunidade") | 2026-06-25 | ALTA | Arquivos canônicos = fonte da verdade; CLAUDE.md roteia (<=150 linhas); separar rules/hypotheses/rejected; ADR append-only com superseded; STATE atualizado no fim; handoff ritual. |
| R6 | Relatos de falha de contexto (Claude/Cursor/Cline/Roo/Windsurf): drift, hipótese virando "feito" | idem (Chris Lema 9 failure modes; Todd Wilkens "state confusion"; Tallyfy; Atlassian) | 2026-06-25 | ALTA | Causa-raiz = acúmulo de contexto, não modelo fraco. Externalizar objetivo/estado; 1 fase por chat; subagents para research. |

## Síntese (o que a pesquisa fixou na arquitetura)

1. **Arquivos > conversa.** Memória externa obrigatória. Confirmado por R5/R6.
2. **Decide vs Validate.** O Claude escreve; um validador Node determinístico (`anchor-doctor`) checa invariantes e falha fechado. R1.
3. **Hooks injetam e bloqueiam.** SessionStart carrega estado; UserPromptSubmit reimpõe o loop; PreCompact força handoff. R2.
4. **Disciplina de 3 estados.** rules / hypotheses / rejected, append-only, evita confundir hipótese com decisão. R5/R6.
5. **ADR append-only + superseded.** Decisão alterada nunca apaga a anterior. R5.
6. **Fases com critério de avanço.** Inspirado em Spec Kit (checkpoint humano) + BMAD (topo do funil de pensamento). R3/R4.
7. **Honestidade fail-closed.** Enforcement determinístico cobre forma/existência dos arquivos, não a semântica perfeita. Documentar limite. R1.

## Limite de escopo da pesquisa

Parada deliberada após R1-R6. Não foram aprofundados: benchmarks de modelos, custo de token por workflow, e ferramentas comerciais de guardrail (Fiddler/Arthur) por serem overkill para um método de arquivos locais. Reabrir só se a validação multiagente apontar lacuna.
