# Este projeto usa o Strategy Anchor OS

Workspace de **estratégia** ancorado. A fonte da verdade **não é a conversa** — são os arquivos em `.strategy-anchor/`. Se algo não está nos arquivos, não aconteceu.

Você **não precisa entender as fases nem decorar slash command** para começar. Você conversa em linguagem natural e o agente detecta, classifica e registra sozinho (**Auto Capture Mode**). Os slash commands são apenas atalhos opcionais.

> Os passos 1 e 2 abaixo já foram feitos NESTA pasta (por isso este README existe aqui). Para começar **outro** projeto do zero, repita os passos 1-2 numa pasta nova.

## Como começar um novo projeto

### 1. (Já feito) Criar a pasta do projeto

Esta pasta. Exemplo Windows de como foi criada:

```bash
mkdir "C:\Users\LUCAS\Downloads\EMBEDED FINANCE ESTRATEGIA"
cd "C:\Users\LUCAS\Downloads\EMBEDED FINANCE ESTRATEGIA"
```

### 2. (Já feito) Instalar o Strategy Anchor OS

```bash
node /caminho/para/strategy-anchor-os/install-strategy-anchor.js --target .
```

Se você está lendo este README, a instalação já rodou aqui.

### 3. Abrir no Claude Code

De dentro desta pasta do projeto:

```bash
claude
```

### 4. Começar com o Start Prompt

Cole o **Start Prompt** abaixo, preencha os 3 campos do fim (`Tema`, `Contexto inicial`, `Objetivo`) e mande. O agente roda o Anchor Loop, lê os arquivos canônicos, detecta o modo certo de começar e registra tudo sozinho.

#### START PROMPT — iniciar projeto estratégico

```text
Vamos iniciar este projeto usando o Strategy Anchor OS.

Quero trabalhar em modo automático, com Auto Capture Mode ativo. Não quero depender de slash commands.

Primeiro, carregue os arquivos canônicos do Strategy Anchor OS e verifique se este projeto já tem estado registrado.

Depois, identifique qual é o melhor modo inicial:

1. Brainstorm — se a ideia ainda estiver aberta, confusa ou exploratória.
2. Contexto — se eu já tiver informações soltas e precisar organizar.
3. Discovery — se precisamos entender problema, público, mercado ou oportunidade.
4. Research — se precisamos pesquisar antes de decidir.
5. Estratégia — se já temos tese e precisamos criar opções estratégicas.
6. Decisão — se já estamos perto de bater o martelo.
7. Execução — se já existe decisão e precisamos transformar em plano.
8. Auditoria — se já existe estratégia e precisamos revisar riscos/contradições.

Se o projeto estiver vazio, comece pela Fase 0 — Intake.

Registre automaticamente:

* contexto inicial em STATE.md;
* fase atual em CURRENT_PHASE.md;
* hipóteses em HYPOTHESES.md;
* dúvidas em STATE.md (Open Questions) ou NEXT_ACTIONS.md;
* próximos passos em NEXT_ACTIONS.md;
* qualquer decisão clara em DECISION_LOG.md/ADR;
* receipt do turno no CONTEXT_LEDGER.md.

Antes de começar, me faça no máximo 5 perguntas essenciais para calibrar o projeto.

Se eu já trouxer contexto suficiente, não faça perguntas desnecessárias: organize o contexto, classifique o projeto e proponha a próxima fase.

Não trate hipótese como decisão: o que ainda não foi batido o martelo entra como hipótese a validar, não como decisão.

Tema do projeto:
[descreva aqui o projeto]

Contexto inicial:
[cole aqui tudo que já existe: ideia, problema, call, produto, mercado, restrições, objetivo, dúvidas]

O que eu quero conseguir ao final:
[ex: tese estratégica, plano de GTM, posicionamento, decisão de produto, plano de execução, diagnóstico]

Comece agora.
```

#### QUICK START PROMPT

```text
Vamos iniciar este projeto no Strategy Anchor OS. Ative Auto Capture Mode, leia os arquivos canônicos, detecte se devo começar por Brainstorm, Contexto, Discovery, Research, Estratégia, Decisão, Execução ou Auditoria. Registre estado, hipóteses, dúvidas e próximos passos automaticamente. Não trate hipótese como decisão. Tema: [descrever]. Contexto inicial: [colar]. Objetivo final: [descrever].
```

> Atalho opcional: `/anchor-start` carrega esse mesmo Start Prompt. É **opcional** — o caminho principal é colar o prompt acima.

## Qual modo inicial escolher?

| Sua situação | Modo inicial | Fase |
|---|---|---|
| Você está perdido, a ideia ainda é vaga | **Brainstorm** | 3 |
| Tem informação solta/bagunçada para organizar | **Contexto** | 1 |
| Quer entender problema, público ou mercado | **Discovery** | 2 |
| Precisa validar com fontes/dados antes de decidir | **Research** | 4 |
| Quer comparar caminhos estratégicos | **Estratégia** | 6 |
| Está perto de bater o martelo | **Decisão** | 7 |
| Já decidiu e quer virar plano | **Execução** | 8 |
| Quer revisar uma estratégia pronta (riscos/contradições) | **Auditoria** | 9 |
| Pasta vazia, nada ainda | **Intake** | 0 |

## Exemplos práticos

### 1. Produto novo — DOC / Embedded Finance
**Objetivo:** decidir se DOC é produto principal, infraestrutura ou tese de mercado.

```text
Vamos iniciar este projeto no Strategy Anchor OS. Ative Auto Capture Mode, leia os arquivos canônicos e detecte o modo inicial. Não trate hipótese como decisão.
Tema: Produto DOC / Embedded Finance.
Contexto inicial: temos o DOC funcionando como peça interna; surgiu a dúvida se ele deve virar produto vendável, ficar como infraestrutura para outras frentes, ou virar uma tese de mercado maior. Ainda não batemos o martelo.
Objetivo final: uma decisão registrada (com ADR) sobre o papel do DOC, sustentada por hipóteses e evidências.
```

### 2. Marketing / Growth — aquisição para wellness
**Objetivo:** definir canal, ICP, oferta e mensagem.

```text
Vamos iniciar este projeto no Strategy Anchor OS. Ative Auto Capture Mode, leia os arquivos canônicos e detecte o modo inicial. Não trate hipótese como decisão.
Tema: estratégia de aquisição para um produto de wellness.
Contexto inicial: produto pronto, sem canal de aquisição definido; temos palpites sobre público mas nada validado; orçamento limitado.
Objetivo final: definir canal principal, ICP, oferta e mensagem — com as suposições registradas como hipóteses a validar antes de virar decisão.
```

### 3. Operação / CS — reorganizar atendimento e retenção
**Objetivo:** diagnosticar gargalos, criar hipóteses e plano de execução.

```text
Vamos iniciar este projeto no Strategy Anchor OS. Ative Auto Capture Mode, leia os arquivos canônicos e detecte o modo inicial. Não trate hipótese como decisão.
Tema: reorganizar atendimento e retenção (CS).
Contexto inicial: churn subindo, atendimento reativo e sem processo claro; suspeitamos de gargalos no onboarding e no tempo de primeira resposta, mas falta diagnóstico.
Objetivo final: um diagnóstico dos gargalos, hipóteses priorizadas e um plano de execução com próximos passos concretos.
```

## Fluxo diário recomendado

1. **Abra a pasta no Claude Code.** O hook injeta o estado atual no início da sessão.
2. **Fale naturalmente** — "vamos priorizar X", "acho que Y, mas precisa validar", "mudei de ideia sobre Z". Sem comando nenhum.
3. **O sistema registra sozinho** decisões, hipóteses, evidências e mudanças de direção nos arquivos certos (Auto Capture Mode), antes de responder.
4. **Se o agente esquecer de registrar**, o Turn Update Gate bloqueia o fim do turno (exit 2) até o Turn Receipt ser escrito.
5. **Ao final**, ele atualiza `HANDOFF.md` e `STATE.md` para a próxima sessão.
6. **Na próxima sessão**, ele retoma **pelos arquivos, não pela conversa**.

## Comandos (atalhos opcionais — o fluxo normal é conversa + Auto Capture)

`/anchor-start`, `/anchor-status`, `/anchor-load`, `/anchor-resume`, `/anchor-decide`, `/anchor-hypo`, `/anchor-research`, `/anchor-phase`, `/anchor-handoff`, `/anchor-nochange`. Nenhum é obrigatório no dia a dia — servem para **forçar** ou ajustar um registro.

## Validar o estado a qualquer momento

```bash
node .strategy-anchor/tests/validate.js
# exit 0 = OK | 1 = warnings | 2 = FAIL-CLOSED (conserte os arquivos antes de avançar)
```

Método completo em `.strategy-anchor/system/` (METHOD, PHASES, ANCHOR_LOOP, OPERATING_RULES). Contrato curto do loop em `CLAUDE.md`.
