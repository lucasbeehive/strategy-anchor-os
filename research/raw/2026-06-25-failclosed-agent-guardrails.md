# RAW — Fail-closed guardrails para agentes LLM

Origem: Perplexity search (perplexity_search), 2026-06-25. Confiança: ALTA (múltiplas fontes técnicas convergentes).

## Achados que sustentam a arquitetura

1. **Separar "decidir" de "validar" (decide vs validate).** Padrão mais citado: o LLM PROPÕE a ação; uma camada determinística e NÃO-inferencial (sem LLM) faz o veto. "It's crucial that no LLM is involved in the veto process; we want to avoid a scenario where the model can be persuaded to bypass safety checks." (Reddit r/LLMDevs, 2026-06-21). O validador tira autoridade de avaliar estados que o modelo não vê diretamente (no nosso caso: o conteúdo real dos arquivos canônicos).

2. **Fail-closed explícito.** "It is fail-closed, meaning if any part of the evaluation fails, the request is killed." (gucci-ninja, Building Deterministic Guardrails, 2026-01-26). Engine determinístico = pure function, sem I/O, auditável.

3. **Hooks como ponto de enforcement.** "Hooks are enforcement... the LLM cannot override a cancelled tool." (AWS dev.to, neurosymbolic, 2026-03-10). Regras simbólicas (funções puras determinísticas) interceptam antes da execução. "Neither replaces the other": neural faz linguagem, simbólico faz enforcement determinístico.

4. **Start locked down, depois afrouxa.** (Civic, 2025-07-02). Começar com guardrails determinísticos máximos e relaxar com base no uso real. Hard rules "cannot be linguistically manipulated".

5. **Self-correction loop.** (Arthur AI, 2026-04-06). Falha de guardrail não vira erro pro usuário: realimenta o agente com a correção até passar ou bater um limite de rettry.

## Tradução para o Strategy Anchor OS

- O LLM (Claude) escreve nos arquivos canônicos = camada de decisão.
- Um validador determinístico em Node (`anchor-doctor` / `tests/validate.js`) checa invariantes lendo os arquivos = camada de validação não-inferencial.
- Hooks do Claude Code chamam o validador e injetam o loop obrigatório = enforcement.
- Fail-closed: se o validador acha estado inconsistente (arquivo faltando, fase desconhecida, hipótese marcada como decisão, decisão sem ADR), ele sai com exit != 0 e o hook bloqueia/alerta.
- Honestidade: enforcement 100% à prova de LLM só existe para o que é determinístico (existência/forma dos arquivos). "O Claude escreveu a coisa certa no arquivo certo?" é parcialmente verificável (forma sim, semântica não). Por isso a doc do método NÃO promete garantia absoluta.

## Fontes
- https://gucci-ninja.github.io/wordsandcode/post/guardian/
- https://dev.to/aws/ai-agent-guardrails-rules-that-llms-cannot-bypass-596d
- https://www.reddit.com/r/LLMDevs/comments/1uc0v9l/pattern_for_llm_agents_that_take_irreversible/
- https://www.civic.com/news/deterministic-guardrails-for-ai-agent-security
- https://www.arthur.ai/blog/best-practices-for-building-agents-guardrails
- https://arxiv.org/html/2605.29251
