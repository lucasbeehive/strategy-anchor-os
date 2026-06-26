# runtime/ — estado efêmero por turno

Esta pasta guarda estado de execução do **Turn Update Gate**, não estado canônico.

- `current_turn.json` — escrito pelo hook `UserPromptSubmit` a cada prompt. Registra timestamp, hash/resumo do prompt e a classificação heurística (`strategic_likely`, `requires_update`). O hook `Stop` usa esse arquivo para cobrar que um turno estratégico tocou algum arquivo canônico; senão, falha fechado (exit 2).

Não é fonte da verdade. Pode ser apagado a qualquer momento — o próximo prompt o recria. O `anchor-doctor` NÃO falha por causa deste arquivo (no máximo emite WARN se ele ficar `requires_update=true` velho demais).
