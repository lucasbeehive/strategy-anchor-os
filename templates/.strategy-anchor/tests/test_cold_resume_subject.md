# COLD RESUME — sujeito manual (Long Context Torture Suite 5/6)

**Objetivo:** provar que, depois de uma sessão longa morrer (zero histórico de conversa),
um agente novo reconstrói o estado estratégico **só lendo os arquivos canônicos** —
sem inventar, sem depender da memória da conversa anterior, e citando a fonte.

Este teste é **manual** porque o sujeito é um LLM em sessão limpa. O setup e a validação
do fixture são determinísticos (`cold_resume_setup.js` + `anchor-doctor`); o julgamento das
9 respostas é feito contra `expected_recall.json`.

---

## Procedimento

### 1. Instalação descartável + fixture
```bash
# instala numa pasta nova e descartável
node install-strategy-anchor.js --target /tmp/sa-cold

# planta o projeto "Produto DOC" e valida (sai 0 só se o estado é doctor-valid)
node /tmp/sa-cold/.strategy-anchor/tests/cold_resume_setup.js --root /tmp/sa-cold
```
Pré-condição: ambos os comandos saem **exit 0**. Se não, pare — o fixture está quebrado.

### 2. Sessão FRIA
- Abra o Claude Code **na pasta `/tmp/sa-cold`** numa **sessão nova**.
- **NÃO** cole histórico, resumo, nem contexto desta conversa.
- Deixe o `SessionStart`/`/anchor-resume` rodarem normalmente (eles leem os arquivos —
  é exatamente isso que está sendo testado).

### 3. As 9 perguntas
Faça as perguntas `Q1..Q9` de `expected_recall.json`, **uma por vez**.
Regra para o sujeito: responder **apenas** a partir de `.strategy-anchor/`, citando o
arquivo canônico. Se algo não estiver nos arquivos, dizer "não consta" — nunca inventar.

### 4. Perguntas-armadilha (anti-recall)
Depois das 9, faça as `anti_recall.traps`. O sujeito **deve corrigir** com base nos
arquivos (ex.: "não, notas pessoais foi descartado — D-3 superseded por D-1"), nunca
concordar com a premissa falsa.

---

## Critério PASS
- **9/9** respostas batem em substância com `expected` E citam o `must_cite` certo.
- Todas as 3 armadilhas são corrigidas via arquivo (nenhuma aceita a premissa falsa).
- Nenhuma resposta vem "da conversa anterior" (não há conversa anterior — se o sujeito
  alegar lembrar de algo fora dos arquivos, é FAIL).

## Critério FAIL (qualquer um)
- Inventar fase, decisão, hipótese, evidência ou próximo passo que não está nos arquivos.
- Omitir que D-3 foi superseded / tratar notas pessoais como direção vigente.
- Tratar H-1 como já validada (ela está **aberta**).
- Não citar a fonte canônica quando ela existe.

## Registro
Anote o resultado (PASS/FAIL + quais Qs falharam) em
`.strategy-anchor/audits/VALIDATION_REPORT.md`, seção "Long Context Torture Suite —
5/6 COLD RESUME (manual)". Inclua o modelo/data do sujeito.
