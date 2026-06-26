# Environment Report — Strategy Anchor OS

> Diagnóstico do ambiente antes de construir o método. Gerado em 2026-06-25.
> Regra: nada inventado. O que falhou está marcado. O que está parcial está marcado.

## Host

| Item | Valor | Status |
|---|---|---|
| OS | Windows 11 Pro (10.0.26200), MINGW64 / Git Bash (Msys) | OK |
| Shell | bash (MINGW64) | OK |
| Working dir | `C:\Users\LUCAS\Desktop` | OK |

## Toolchain detectada

| Ferramenta | Comando de detecção | Resultado | Status |
|---|---|---|---|
| Node.js | `node --version` | v22.14.0 | OK |
| npm | `npm --version` | 10.9.2 | OK |
| Python | `python --version` / `python3` | ausente | MISSING |
| Git | `git --version` | 2.54.0.windows.1 | OK |
| GitHub CLI | `gh --version` | 2.89.0 | OK |
| Claude Code CLI | `claude --version` | 2.1.174 | OK |
| Codex CLI | `which codex` / `codex --version` | codex-cli 0.128.0 em `/c/node/codex` | OK |

**Decisão de arquitetura derivada:** Python ausente, Node presente. O instalador será **Node puro, sem dependências** (cross-platform, roda em qualquer pasta). Hooks também serão scripts Node, não bash/powershell, para portabilidade no Windows.

## Codex CLI (avaliador externo)

- Binário: `/c/node/codex`, versão `codex-cli 0.128.0`.
- Login: `codex login status` -> **"Logged in using ChatGPT"** (OK, não precisa de API key).
- Execução não-interativa: **`codex exec [PROMPT]`** (alias `codex e`). Confirmado por smoke-test.
- Flags relevantes do `codex exec`:
  - `-s, --sandbox <MODE>` (usaremos `read-only` para as críticas, pois só leem arquivos).
  - `--skip-git-repo-check` (necessário para rodar fora de repo git).
  - `-C, --cd <DIR>` (define a raiz de trabalho do agente).
  - `-o, --output-last-message <FILE>` (captura a resposta final limpa em arquivo).
  - `-m, --model <MODEL>` (override de modelo, opcional).
- **Smoke-test executado:** `codex exec -s read-only --skip-git-repo-check "Reply with exactly the text: CODEX_OK"` -> retornou `CODEX_OK`, exit 0, ~12.7k tokens.
- Ruído observado (não-bloqueante): Codex tenta conectar MCPs próprios (linear/notion/figma) que estão sem auth e imprime erros `AuthRequired`. Não afeta a execução read-only. Para as críticas, isso é irrelevante.
- **Plano de uso:** rodar os 10 prompts de crítica via `codex exec -s read-only --skip-git-repo-check -C <repo> -o validation/codex_outputs/<n>.txt "$(cat prompt)"`. Raw output salvo sempre.

## MCPs no Claude Code

`claude mcp list`:

| MCP | Transporte | Status |
|---|---|---|
| perplexity | `npx -y @perplexity-ai/mcp-server` (stdio) | Connected |
| perplexity-docs | https://docs.perplexity.ai/mcp (HTTP) | Connected |
| linear_via_proxy | node local | Connected |
| elevenlabs | uvx | Connected |
| heygen | HTTP | Needs auth (irrelevante aqui) |

**Perplexity:** disponível como MCP `perplexity` (tools `perplexity_search`, `perplexity_ask`, `perplexity_reason`, `perplexity_research`) e há a skill local `pesquisa-perplexity`. A pesquisa de validação de arquitetura usará as tools `perplexity_search` via subagentes paralelos (padrão da skill), com síntese consolidada.

## Subagentes no Claude Code

- Tool `Agent` disponível com tipos: `general-purpose`, `Explore`, `Plan`, e outros.
- Subagentes rodam isolados, com context window próprio, e retornam um resumo. Serão usados para: (a) pesquisa Perplexity paralela; (b) as 10 auditorias da arquitetura.

## GitHub

- `gh auth status`: **logado como `lucasbeehive`** (keyring), protocolo HTTPS, scopes `gist, read:org, repo, workflow`. Pode criar repo.
- `git config --global user.name` / `user.email`: **VAZIOS**. Precisará setar identidade local no repo antes do primeiro commit (decisão razoável: usar identidade local no repo, não global, para não mexer na config global do usuário). Fallback se indesejado: gerar comando para o usuário rodar.

## Capacidades confirmadas vs fallback

| Capacidade | Disponível? | Fallback se falhar |
|---|---|---|
| Instalador Node | Sim | n/a |
| Hooks Claude Code (settings.json) | Sim (a validar no teste real) | comandos `/anchor-*` + guarda manual documentada |
| Codex como avaliador | Sim | reduzir para crítica só-Claude e marcar validação parcial |
| Perplexity pesquisa | Sim | conhecimento prévio + marcar evidência como "sem fonte externa" |
| Subagentes Claude | Sim | auditoria sequencial single-agent, marcar parcial |
| gh repo create | Sim (autenticado) | gerar comando exato para o usuário rodar |
| git commit identity | Parcial (config global vazia) | setar identidade local no repo |

## Conclusão do diagnóstico

Ambiente **suficiente para execução completa**. Nenhum bloqueio. Único ponto de atenção: identidade git global vazia (resolvido com config local no repo). Instalador e hooks serão Node-only por causa da ausência de Python e do host Windows.
