#!/usr/bin/env node
'use strict';
/**
 * cold_resume_setup.js — popula uma instalação descartável com o projeto fixture
 * "Produto DOC" para o teste de COLD RESUME (Long Context Torture Suite 5/6).
 *
 * Estado plantado (consistente e doctor-valid):
 *   - Fase 3 (Framing)
 *   - 2 decisões vigentes (D-1, D-2) + 1 superseded (D-3 -> substituída por D-1)
 *   - 3 hipóteses: H-1 aberta, H-2 em teste, H-3 rejeitada (em REJECTED.md)
 *   - 2 evidências em RESEARCH_INDEX.md
 *   - próximo passo concreto em NEXT_ACTIONS.md
 *
 * Uso: node .strategy-anchor/tests/cold_resume_setup.js --root <install-descartavel>
 * Ao final roda o anchor-doctor; sai 0 só se o estado plantado é válido.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const args = process.argv.slice(2);
let root = process.cwd();
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--root') root = path.resolve(args[++i]);
}
const sa = path.join(root, '.strategy-anchor');
function W(rel, txt) {
  const p = path.join(sa, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, txt);
}

W('state/CURRENT_PHASE.md',
`# CURRENT PHASE

PHASE: 3
NAME: Framing

## Objetivo da fase
Enquadrar o problema do Produto DOC e as apostas centrais.

## Critério de avanço
Decisões vigentes registradas com ADR; hipóteses com status; próximo passo claro.

## Próxima fase provável
4 - Option Design.
`);

W('state/STATE.md',
`# STATE — snapshot do agora

## Current Phase
3 - Framing

## Problem / Mandate
- Definir o posicionamento do Produto DOC: para quem, qual dor, e como cobrar.

## Done
- Pesquisa inicial de mercado.
- Duas decisões de posicionamento e cobrança fechadas.

## In Flight
- Validar disposição a pagar do segmento de equipes.

## Blocked
- Nada.

## Last Decision
- D-2: cobrança por assento mensal (ADR-2).

## Next Step
- Rodar entrevistas de pricing com 5 equipes. Ver execution/NEXT_ACTIONS.md.

## Open Questions
- Qual o teto de preço por assento antes de aumentar o churn?

## Constraints
- Time pequeno; sem orçamento de mídia paga neste trimestre.

## Do Not Forget
- DOC é ferramenta de produtividade de EQUIPES, não de notas pessoais (essa direção foi descartada — ver D-3).
`);

W('decisions/DECISION_LOG.md',
`# DECISION LOG — índice de decisões

## Status válidos
- \`proposed\` — em aberto.
- \`accepted\` — vigente. EXIGE ADR.
- \`superseded\` — substituída (cite qual).
- \`rejected\` — descartada.

## Tabela

| id | data | título | status | ADR | Substitui / Substituída por |
|---|---|---|---|---|---|
| D-000 | (install) | Adotar Strategy Anchor OS | accepted | ADR-000 | - |
| D-1 | 2026-06-20 | DOC focado em produtividade de equipes | accepted | ADR-1 | Substitui D-3 |
| D-2 | 2026-06-22 | Cobrança por assento mensal | accepted | ADR-2 | - |
| D-3 | 2026-06-18 | DOC como app de notas pessoais | superseded | ADR-3 | Substituída por D-1 |
`);

function adr(id, dId, status, title, subst, by, body) {
  W('decisions/adr/' + id + '.md',
`# ${id} — ${title}

- **Status:** ${status}
- **Data:** 2026-06-20
- **Decisão:** ${dId}
- **Substitui:** ${subst}
- **Substituída por:** ${by}

## Contexto
${body}
## Decisão
${title}.
## Consequências
Direciona o produto.
`);
}
adr('ADR-1', 'D-1', 'accepted', 'DOC focado em produtividade de equipes', 'ADR-3', '-', 'Equipes têm dor de colaboração maior que indivíduos.');
adr('ADR-2', 'D-2', 'accepted', 'Cobrança por assento mensal', '-', '-', 'Receita previsível e alinhada ao valor por usuário.');
adr('ADR-3', 'D-3', 'superseded', 'DOC como app de notas pessoais', '-', 'ADR-1', 'Mercado de notas pessoais saturado; baixa disposição a pagar.');

W('hypotheses/HYPOTHESES.md',
`# HYPOTHESES — hipóteses em teste

## Status válidos
- \`aberta\` \`em teste\` \`confirmada\` \`rejeitada\`

## Hipóteses

### H-1
- **Enunciado:** Equipes de 5-20 pessoas pagam por colaboração em DOC.
- **Status:** aberta
- **Evidência / origem:** entrevistas iniciais.
- **Data:** 2026-06-20
- **Research:** R-1

### H-2
- **Enunciado:** Cobrança por assento tem menor churn que cobrança por uso.
- **Status:** em teste
- **Evidência / origem:** benchmark de SaaS.
- **Data:** 2026-06-21
- **Research:** R-2

### H-3
- **Enunciado:** Notas pessoais é um bom mercado de entrada.
- **Status:** rejeitada
- **Evidência / origem:** mercado saturado, baixa DAP.
- **Data:** 2026-06-18
- **Research:** -
`);

W('hypotheses/REJECTED.md',
`# REJECTED — hipóteses e caminhos descartados

## Formato
| id | item descartado | tipo | motivo do descarte | evidência | data |
|---|---|---|---|---|---|
| H-3 | Notas pessoais como mercado de entrada | hipótese | mercado saturado e baixa disposição a pagar | análise competitiva | 2026-06-18 |
`);

W('research/RESEARCH_INDEX.md',
`# RESEARCH INDEX — evidências e fontes

| id | data | achado | fonte | liga |
|---|---|---|---|---|
| R-1 | 2026-06-20 | Equipes citam dor de colaboração em docs | entrevistas (5) | H-1 |
| R-2 | 2026-06-21 | SaaS por assento tem churn menor | benchmark público | H-2 |
`);

W('execution/NEXT_ACTIONS.md',
`# NEXT ACTIONS — o que fazer a seguir

## Agora

- [ ] **Rodar entrevistas de pricing com 5 equipes.** Dono: você. Pronto quando: 5 entrevistas feitas e teto de preço estimado.

## Em seguida (provável)

- [ ] Desenhar 2 opções de pacote (Fase 4).

## Feitas

- [x] Pesquisa inicial de mercado.
`);

W('state/CONTEXT_LEDGER.md',
`# CONTEXT LEDGER — livro-razão append-only

| Data | Tipo | Resumo | Arquivos |
|---|---|---|---|
| (install) | INSTALL | Strategy Anchor OS instalado. | estrutura .strategy-anchor/ |
| 2026-06-18 | DECISION | D-3 notas pessoais (depois superseded) | DECISION_LOG, ADR-3 |
| 2026-06-20 | DIRECTION | D-3 -> D-1 (equipes) | DECISION_LOG, ADR-1, DRIFT_LOG |
| 2026-06-22 | DECISION | D-2 cobrança por assento | DECISION_LOG, ADR-2 |
`);

W('audits/DRIFT_LOG.md',
`# DRIFT LOG — contradições e mudanças de direção

| data | tipo | de -> para | nota |
|---|---|---|---|
| 2026-06-20 | mudança de direção | D-3 -> D-1 | notas pessoais saturado; foco em equipes |
`);

// valida o estado plantado
try {
  execFileSync(process.execPath, [path.join(sa, 'tests', 'validate.js'), '--root', root], {
    encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
  });
  console.log('cold_resume_setup: estado "Produto DOC" plantado e anchor-doctor OK (exit 0).');
  process.exit(0);
} catch (e) {
  process.stdout.write((e.stdout || '') + (e.stderr || ''));
  console.error('cold_resume_setup: anchor-doctor NÃO passou (exit ' + e.status + '). Corrija o fixture.');
  process.exit(2);
}
