# Comandos do Strategy Anchor OS

Os slash commands ficam ativos em `.claude/commands/` (é de lá que o Claude Code os lê). Esta pasta é só referência.

> **Todos os comandos abaixo são overrides opcionais.** O fluxo normal é o AUTO CAPTURE MODE: você conversa em linguagem natural e o agente registra decisões/hipóteses/evidências/mudanças de direção sozinho. Use os comandos só para FORÇAR ou ajustar um registro — nenhum é obrigatório no dia a dia.

| Comando | O que faz |
|---|---|
| `/anchor-status` | Roda o anchor-doctor e mostra o estado atual (só leitura). |
| `/anchor-load` | Reconstrói o contexto a partir dos arquivos (Fase 1). |
| `/anchor-decide <título>` | Registra uma decisão como ADR + linha no DECISION_LOG. |
| `/anchor-hypo <enunciado>` | Cria/atualiza hipótese com Status. |
| `/anchor-research <tema>` | Registra pesquisa (raw + RESEARCH_INDEX). |
| `/anchor-phase <0-10\|next>` | Avança de fase checando o critério de saída. |
| `/anchor-handoff` | Ritual de fim de sessão (HANDOFF + STATE). |
| `/anchor-resume` | Retomada: responde as 9 perguntas de recall a partir dos arquivos. |
| `/anchor-nochange` | Marca o turno como exploratório/sem mudança e libera o Turn Update Gate (nunca para decisão/hipótese/evidência/mudança de direção). |

Validador manual a qualquer momento: `node .strategy-anchor/tests/validate.js`
