# ACME Intelligence

**Agente no ar: https://acme-agente-comercial.vercel.app**

Agente de IA que responde, em português, perguntas de negócio sobre as vendas da rede fictícia ACME (6 lojas, julho a novembro de 2026). Feito com o [eve](https://eve.dev), o framework de agentes da Vercel, e o modelo Gemini 3.5 Flash Lite.

```
Usuário: Qual loja teve o maior faturamento em outubro?
Agente:  A ACME Paulista, com R$ 501.138,02 de faturamento líquido em outubro.
         Ela lidera em todos os meses do período; a segunda é a ACME Barra (R$ 459.911,33).
```

## Como funciona

O modelo entende a pergunta, escolhe uma ferramenta e escreve a resposta. **Todo número sai de código TypeScript determinístico e testado**, nunca de conta feita pelo modelo. Cada número tem um teste que o compara com um gabarito calculado à parte em pandas (`analise/gabarito.py`).

```
pergunta ──► LLM (Gemini) ──► tool (zod) ──► service (cálculo) ──► repositório (CSVs)
                 ▲                                │
                 └──── JSON com números e avisos ─┘
```

## Respostas esperadas e pontos de atenção nos dados

| # | Pergunta | Resposta | Ponto de atenção |
|---|---|---|---|
| 1 | Maior faturamento em outubro | **ACME Paulista, R$ 501.138,02** | Nenhum: é a pergunta de controle. |
| 2 | Categoria que mais cresceu set → out | **Cadeiras, +16,6%** (+17,7% nas mesmas lojas) | A ACME Moinhos abriu em 01/09 e fica fora da comparação de mesmas lojas. Sem ela, Mesas passa de +0,5% para −4,2%. |
| 3 | Unidades da Cadeira Escritório Flex em Curitiba em novembro | **39 unidades** | 24 delas foram na semana de Black Friday (23 a 29/11). |
| 4 | Produto indo mal | **Luminária de Mesa Arco**: 397 → 101 unidades/mês | "Indo mal" é vago. O critério é a tendência de unidades, e o agente diz qual critério usou. |
| 5 | Produto com maior margem | **Não dá para calcular** | Não existe custo nos dados. O agente explica e não inventa número. |

## Rodar localmente

Requer Node.js 26, a mesma versão definida em `package.json` e usada na Vercel.

```powershell
npm install
```

```powershell
npm test
```

Para conversar com o agente, copie `.env.example` para `.env` e cole a chave do Google AI Studio (https://aistudio.google.com/apikey). Depois:

```powershell
npm run dev
```

`npm run dev` abre o terminal do eve, e `npm run dev:all` sobe também o chat web (precisa da CLI da Vercel). `npm run eval` testa o agente com o Gemini: cada uma das 5 perguntas é feita de 3 jeitos diferentes, e todas precisam chegar ao mesmo número.

## O que ficou de fora

- **Login.** O chat é público, porque os dados são fictícios. Em produção, ele só abre sem login com `ACME_CHAT_PUBLICO=1`.
- **Banco de dados.** Os três CSVs vão embutidos no código. Dados novos exigem um novo deploy.
- **Dashboard.** A entrega é só o agente conversacional.
- **Perguntas além das 5 do case.** O agente responde outras perguntas sobre os mesmos dados, mas só as 5 têm gabarito, teste e avaliação.
- **Dados que não existem na base:** custo, margem, estoque, metas e clientes. O agente avisa em vez de estimar.
- **Previsões e períodos fora de 01/07 a 30/11/2026.** O agente avisa que não tem esses dados.

## Detalhes técnicos

### Camadas

| Camada | Pasta | Papel |
|---|---|---|
| Domínio | `src/domain` | Tipos e regras de negócio: faturamento, Black Friday, loja madura, soma em reais. |
| Dados | `src/data` | Única camada que lê os CSVs. Valida e liga vendas a lojas e produtos. |
| Services | `src/services` | Cálculos: consulta de vendas, comparação de períodos, tendência, descrição da base. |
| Tools | `agent/tools` | Camada fina: valida a entrada com zod e chama um service. |
| Agente | `agent/agent.ts`, `agent/instructions.md` | Modelo, limites, definições e premissas. |
| Chat web | `apps/web`, `agent/channels/eve.ts` | Interface Next.js. |

### Ferramentas do agente

| Tool | Para que serve | Pergunta |
|---|---|---|
| `consultar_vendas` | Totais e rankings com filtros e agrupamento. Separa a Black Friday sozinha. | Q1, Q3 |
| `comparar_periodos` | Variação entre dois períodos, com todas as lojas e só com as mesmas lojas. | Q2 |
| `tendencia_produtos` | Série mensal por produto, da maior queda para a menor. | Q4 |
| `descrever_dados` | Lojas, produtos, definições e o que não existe na base. | Q5 |

As ferramentas padrão do eve (bash, arquivos, busca na web) estão desligadas. A busca na web tem ainda um `disableTool()` próprio, porque com Gemini o eve ligaria a busca do Google, que não tem cota gratuita.

### Decisões

- **Faturamento = líquido de desconto** (`quantidade × preço × (1 − desconto)`), que é o que entrou no caixa.
- **Loja madura = abriu antes do primeiro dia do período.** Toda comparação devolve as duas visões, e a principal é a de mesmas lojas.
- **Avisos obrigatórios em código.** Quando o período inclui a Black Friday ou uma loja nova, a ferramenta devolve a frase que o agente deve citar, em vez de depender da memória do modelo.
- **Dinheiro sem erro de arredondamento.** A soma é feita em inteiros de 1/10.000 de real (`somarReais`), o que dá R$ 501.138,02 e não ,01.
- **Datas como texto ISO**, para comparar sem problema de fuso horário.
- **Nomes resolvidos no código.** "curitiba", "cadeira flex" e "Batel" viram as entidades certas, sem acento e com nome parcial.
- **Respostas estáveis.** A temperatura fica no padrão do Gemini 3, como o Google recomenda. A consistência vem dos números determinísticos, das instruções e de um teto de 5 consultas por pergunta (`agent/lib/limite.ts`).
- **Custo controlado.** `limits.sessionUsage` encerra conversas acima de 400 mil tokens de entrada ou 40 mil de saída.

### Testes

- `npm test`: 37 testes (Vitest) dos cálculos contra o gabarito, sem modelo e sem internet.
- `npm run eval`: 15 avaliações do agente com o Gemini. `npm run eval:repetido` roda tudo 3 vezes para medir se a resposta se repete.

### Deploy na Vercel

1. Importe o repositório na Vercel, mantendo a pasta raiz. O `vercel.ts` já descreve o agente e o chat web.
2. Em **Settings → Environment Variables**, adicione `GOOGLE_GENERATIVE_AI_API_KEY` (chave do Google AI Studio) e `ACME_CHAT_PUBLICO` = `1`.
3. Cada `git push` na `master` gera um novo deploy.
