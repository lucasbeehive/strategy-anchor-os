# Pesquisa — Stop hook fail-closed no Claude Code (base do Turn Receipt Gate)

Fonte: documentação de hooks do Claude Code + verificação via Perplexity MCP (2026-06).
Resumo do que sustenta o desenho do `hooks/stop.js` e do Turn Receipt Contract.

## Achados que importam

1. **Exit code 2 no Stop hook = erro bloqueante.** O `stderr` do hook é devolvido ao
   Claude e o turno **não** encerra: o agente é forçado a continuar (corrigir). É o
   mecanismo certo para "ainda não registrou o turno estratégico, volte e registre".

2. **`stop_hook_active = true` NÃO é proteção contra loop.** É só um sinal de que o Stop
   já está sob controle de um hook (já houve pelo menos um ciclo). **Não existe** limite
   de iterações embutido: evitar loop infinito é responsabilidade de quem escreve o hook.
   → Por isso o bypass ingênuo `if (stop_hook_active) process.exit(0)` é perigoso: libera
   o turno **sem prova de registro**. Foi exatamente o furo que esta iteração fechou.

3. **Parada explícita sem fingir sucesso.** Emitir `{"continue": false, "stopReason": "..."}`
   com exit 0 encerra o turno de forma **explícita e auditável** — diferente de um exit 0
   silencioso. Permite parar o loop sem mentir que registrou.

4. **Fail-closed > fail-open para disciplina.** Para um sistema cuja única função é cobrar
   registro, a falha seseguro é **travar** (exit 2 / continue:false + marca de violação),
   nunca deixar passar. Qualquer caminho que dependa da boa vontade do LLM é furo.

## Como isso virou desenho (resumo)

- **Retries limitados:** `recovery_attempts < MAX_RECOVERY (=2)` → exit 2 com a diretiva de
  registrar `TURN_ID=<id>`. Dá ao agente a chance de se corrigir sozinho (auto-capture).
- **Esgotou o retry:** grava `BREACH turno <id>` em `audits/AUDIT_LOG.md`, marca
  `status=failed` e emite `{"continue": false}`. Para o loop **sem** exit 0 silencioso.
- **BREACH é veneno determinístico:** `validate.js` (Seção 13b) varre `AUDIT_LOG.md` e
  **falha fechado** enquanto houver `BREACH turno <id>` sem o Turn Receipt correspondente.
  O `current_turn.json` pode ser sobrescrito pelo próximo prompt, mas o BREACH persiste no
  ledger até alguém escrever o receipt. Não dá para "esperar a janela limpar" e escapar.
- **mtime é só sinal auxiliar:** tocar arquivo (mudar mtime) **não** satisfaz o gate;
  só o Turn Receipt (heading `## Turn Receipt — <id>` ou token `TURN_ID=<id>` em
  `CONTEXT_LEDGER.md`/`AUDIT_LOG.md`) conta como prova.

## Pergunta de stress que o desenho precisa sobreviver
> "Este método ainda pode passar sem registrar um turno estratégico depois de sessão longa
> ou com `stop_hook_active`?"

Resposta de projeto: **não**. Sessão longa não afeta o gate (estado vem dos arquivos, não da
janela). `stop_hook_active` não é bypass — leva ao caminho de retry e, no limite, a BREACH +
parada explícita + `anchor-doctor` fail-closed. O único jeito de "passar" é **de fato
registrar** o Turn Receipt. Coberto por `tests/test_stop_recovery_gate.js` e
`tests/test_turn_receipt_gate.js`.
