# RAW — Mecânica de hooks do Claude Code

Origem: Perplexity search, 2026-06-25. Confiança: ALTA (morphllm + claudefa.st + codeaholicguy, cruzados, 2026).

## Fatos técnicos verificados

- Hooks ficam em `.claude/settings.json` (projeto, commitável), `.claude/settings.local.json` (pessoal), `~/.claude/settings.json` (global), ou managed (enterprise). Precedência: managed > project > local > user.
- Estrutura: `{"hooks": {"<Event>": [{"matcher": "...", "hooks": [{"type":"command","command":"...","timeout":N}]}]}}`.
- Handler `type`: `command` (shell), `http`, `mcp_tool`, `prompt` (julgamento de modelo, 30s), `agent` (subagente, 60s).
- Entrada: JSON no **stdin** com `session_id`, `transcript_path`, `cwd`, `hook_event_name`, e campos específicos do evento.
- Saída: **stdout** pode ser JSON estruturado; em `SessionStart` e `UserPromptSubmit` o stdout também é injetado como contexto. JSON: `hookSpecificOutput.additionalContext` injeta texto pro próximo turno.
- **Exit code 2 = erro bloqueante**: usa stderr como mensagem e bloqueia (nos eventos que permitem bloquear).
- `${CLAUDE_PROJECT_DIR}` disponível nos comandos para caminho do projeto.
- `async: true` (jan/2026) roda hook em background sem bloquear (bom para backup/log; NÃO para enforcement).

## Eventos relevantes para o método

| Evento | Quando | Bloqueia? | Uso no método |
|---|---|---|---|
| SessionStart | início/resume/clear/após compact (matchers: startup, resume, clear, compact) | Não | Injetar STATE + CURRENT_PHASE + HANDOFF + loop obrigatório como additionalContext |
| UserPromptSubmit | ao enviar prompt (sem matcher, timeout 30s) | **Sim (exit 2)** | Injetar o ANCHOR LOOP + diretiva de classificação/drift a cada prompt; rodar doctor leve |
| PreCompact | antes da compactação (matchers: manual, auto) | Sim | Forçar dump de HANDOFF/checkpoint antes de perder contexto |
| Stop | Claude termina a resposta | Sim (exit 2 força continuar) | Lembrar de atualizar STATE/HANDOFF se houve mudança estratégica (usar com cautela p/ não criar loop) |
| SessionEnd | sessão termina | Não | Log de encerramento |

## Decisões de design derivadas

1. Hooks serão **Node** (`node .strategy-anchor/hooks/<x>.js`) porque Python está ausente e o host é Windows/Git Bash. Node lê stdin JSON e imprime additionalContext de forma portável.
2. `SessionStart` injeta o estado atual (fail-safe de carregamento: se faltar arquivo canônico, injeta aviso de fail-closed).
3. `UserPromptSubmit` injeta o loop obrigatório (LOAD/CLASSIFY/CHECK DRIFT/UPDATE/RESPOND/CHECKPOINT). Mantido leve (timeout 30s).
4. `PreCompact` chama o doctor e força handoff; se HANDOFF desatualizado, escreve aviso.
5. `Stop` será **advisory (exit 0)** por padrão para não criar loop infinito; o enforcement duro fica no doctor + UserPromptSubmit. Documentado em HOOKS_REPORT.
6. Fallback: se hooks não dispararem no ambiente, os comandos `/anchor-*` e o `anchor-doctor` manual cobrem o mesmo, e a validação é marcada como parcial.

## Fontes
- https://www.morphllm.com/claude-code-hooks
- https://claudefa.st/blog/tools/hooks/hooks-guide
- https://codeaholicguy.com/2026/06/17/i-read-every-claude-code-hook-so-you-dont-have-to/
- https://www.gend.co/blog/configure-claude-code-hooks-automation
- https://code.claude.com/docs/en/hooks-guide
