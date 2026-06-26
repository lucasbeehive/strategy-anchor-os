---
description: Mostra a saúde do workspace (anchor-doctor) e o estado atual.
---

Rode o validador determinístico e reporte o resultado SEM inventar nada:

1. Execute: `node .strategy-anchor/tests/validate.js`
2. Mostre o exit code e interprete: 0 = OK, 1 = WARN, 2 = FAIL-CLOSED.
3. Se exit 2, liste cada `✗` e diga exatamente qual arquivo canônico corrigir. NÃO avance nenhuma fase enquanto estiver em FAIL-CLOSED.
4. Leia `.strategy-anchor/state/STATE.md` e `.strategy-anchor/state/CURRENT_PHASE.md` e resuma em até 8 linhas: fase atual, problema/mandato, última decisão, próximo passo, open questions.
5. Não altere arquivos neste comando. É só leitura/diagnóstico.
