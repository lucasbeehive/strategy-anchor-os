---
description: Registra uma pesquisa no RESEARCH_INDEX e salva o bruto em research/raw.
argument-hint: <tema da pesquisa>
---

Registrar pesquisa sobre: "$ARGUMENTS"

> Override manual. No uso normal o AUTO CAPTURE MODE já registra evidências ("a pesquisa mostrou...", "o cliente falou...", "os dados mostram...") automaticamente. Use este comando só para forçar/organizar um registro específico de pesquisa.

Toda evidência precisa de origem e fonte rastreáveis. Faça:

1. Pegue o próximo id `R-<n>` em `.strategy-anchor/research/RESEARCH_INDEX.md`.
2. Crie `.strategy-anchor/research/raw/AAAA-MM-DD-<slug>.md` usando `.strategy-anchor/templates/RESEARCH_TEMPLATE.md`. Preencha: pergunta, achados acionáveis, detalhe e FONTES (URLs/docs). Se a pesquisa veio do Perplexity ou de subagentes, diga isso na origem.
3. Adicione a linha em `RESEARCH_INDEX.md`: id, tema, data, origem, fonte, arquivo raw, e "usado em" (qual H-n / D-n / ADR esta pesquisa sustenta ou derruba).
4. Se a pesquisa confirma/derruba uma hipótese, atualize o Status dela em `HYPOTHESES.md` (e REJECTED.md se derrubou).
5. Não transforme pesquisa em decisão automaticamente. Decisão é ato separado: exige registro de ADR + linha no `DECISION_LOG.md` (o AUTO CAPTURE faz isso quando a fala for claramente uma decisão; `/anchor-decide` é só override manual para forçar).
