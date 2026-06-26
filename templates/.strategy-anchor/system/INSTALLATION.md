# INSTALLATION — como o método é instalado

> O instalador é Node puro, sem dependências (Python não é exigido). Roda em qualquer pasta.

## Formas de instalar

### A. Comando global (recomendado)
A partir do repositório do método:
```
npm install -g .        # ou: npm link
```
Isso expõe o binário `strategy-anchor`. Depois, em qualquer pasta:
```
mkdir produto-doc
cd produto-doc
strategy-anchor install
claude
```

### B. Script direto (sem instalar nada)
```
cd minha-pasta
node /caminho/para/strategy-anchor-os/install-strategy-anchor.js
```

### C. Dentro do repo do método
```
node install-strategy-anchor.js --target /caminho/da/pasta
```

## O que o instalador faz

1. Detecta se já existe instalação (`.strategy-anchor/`). Se existe, não sobrescreve sem `--force`; faz backup do que mudar.
2. Cria a estrutura `.strategy-anchor/` completa (system, state, decisions, hypotheses, research, brainstorm, execution, handoffs, audits, templates, commands, hooks, tests).
3. Cria/atualiza na raiz: `CLAUDE.md` (com backup se já existir), `README.md` (só se não existir), `.gitignore` (merge aditivo).
4. Instala os comandos `/anchor-*` em `.claude/commands/`.
5. Instala os hooks em `.claude/settings.json` (merge se já existir, com backup).
6. Registra a instalação em `.strategy-anchor/audits/INSTALL_LOG.md`.

## Flags

- `--force` : sobrescreve arquivos existentes (sempre com backup `.bak.<timestamp>`).
- `--target <dir>` : instala em outra pasta (default: cwd).
- `--no-hooks` : não escreve `.claude/settings.json` (fallback manual).
- `--dry-run` : mostra o que faria, sem escrever.

## Pós-instalação

- Abra `claude` na pasta. O hook `SessionStart` injeta o estado atual.
- Rode `/anchor-status` para ver a saúde (chama o anchor-doctor).
- Comece pela Fase 0 (Intake): descreva o problema; o agente registra em STATE.md.

## Verificação

```
node .strategy-anchor/tests/validate.js
```
Exit 0 = saudável. Exit 2 = fail-closed (estado quebrado, ver mensagem).
