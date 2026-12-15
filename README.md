# ACME Intelligence

Agente de IA que responde, em português, perguntas de negócio sobre as vendas da rede fictícia ACME (6 lojas, julho a novembro de 2026). Feito com o [eve](https://eve.dev), o framework de agentes da Vercel, com o modelo Gemini 3.5 Flash Lite (API direta do Google) e um chat web.

```
Você:   Qual loja teve o maior faturamento em outubro?
Agente: A ACME Paulista, com R$ 501.138,02 de faturamento líquido em outubro.
        Ela lidera em todos os meses do período; a segunda é a ACME Barra (R$ 459.911,33).
```

## A ideia central: o modelo não faz contas

O LLM entende a pergunta, escolhe a ferramenta e escreve a resposta. **Todo número sai de código TypeScript determinístico e testado.** Assim a resposta não depende de o modelo somar 10.989 linhas de cabeça, e cada número tem um teste que o compara com um gabarito calculado à parte em pandas.

```
pergunta ──► LLM (Gemini) ──► tool (zod) ──► service (cálculo) ──► repositório (CSVs)
                 ▲                                │
                 └──── JSON com números e avisos ─┘
```

| Camada | Pasta | Papel |
|---|---|---|
| Domínio | `src/domain` | Tipos e regras de negócio: o que é faturamento, Black Friday, loja madura, soma em reais sem erro de arredondamento. |
| Dados | `src/data` | Única camada que conhece os CSVs. Lê, valida e liga vendas a lojas e produtos, uma vez por processo. |
| Services | `src/services` | Cálculos: consulta de vendas, comparação de períodos, tendência por produto, descrição da base. |
| Tools | `agent/tools` | Camada fina: valida a entrada com zod e chama um service. Nenhuma regra de negócio aqui. |
| Agente | `agent/agent.ts`, `agent/instructions.md` | Modelo, limites, e as definições e premissas que o modelo deve seguir. |
| Chat web | `apps/web`, `agent/channels/eve.ts` | Interface Next.js gerada pelo eve. |

Sem interfaces nem injeção de dependência além do necessário: os services recebem o repositório como parâmetro, o que já basta para testar com dados de mentira.

### As quatro tools

| Tool | Para que serve | Pergunta do case |
|---|---|---|
| `consultar_vendas` | Totais e rankings com filtros (loja, cidade, categoria, produto) e agrupamento. Separa a semana de Black Friday. | Q1, Q3 |
| `comparar_periodos` | Variação absoluta, % e % por dia entre dois períodos, com e sem lojas novas. | Q2 |
| `tendencia_produtos` | Série mensal por produto, ordenada da maior queda, com o critério escrito no resultado. | Q4 |
| `descrever_dados` | Lojas, produtos, colunas, definições, eventos e **o que não existe** na base. | Q5 |

As ferramentas padrão do eve (bash, arquivos, `web_fetch`, `web_search`) estão desligadas com `defaultTools: false`, e a busca na web ainda tem um `disableTool()` próprio em `agent/tools/web_search.ts`: com Gemini 3, o eve ligaria a busca do Google, que não tem cota gratuita e dá "quota exceeded" na primeira pergunta. O agente só sabe o que está nos CSVs.

## Respostas esperadas e as pegadinhas

Gabarito calculado à parte em `analise/gabarito.py` (pandas). Os testes em `tests/` conferem cada número.

| # | Pergunta | Resposta | Pegadinha |
|---|---|---|---|
| 1 | Maior faturamento em outubro | **ACME Paulista, R$ 501.138,02** | Nenhuma de verdade: é a pergunta de controle. Ganha no líquido, no bruto e em unidades. |
| 2 | Categoria que mais cresceu set → out | **Cadeiras, +16,6%** (+17,7% nas mesmas lojas) | A ACME Moinhos abriu em 01/09. Com ela, Mesas parece crescer +0,5%; sem ela, cai 4,2%. Setembro tem 30 dias e outubro 31. |
| 3 | Unidades da Cadeira Escritório Flex em Curitiba em novembro | **39 unidades** | 24 delas (60%) foram na semana de Black Friday (23 a 29/11). Curitiba tem uma loja só, a ACME Batel. |
| 4 | Produto indo mal | **Luminária de Mesa Arco**: 397 → 101 unidades/mês | "Indo mal" é vago. Menor faturamento aponta o Cesto Organizador (barato e estável); menor volume aponta o Sofá Retrátil Bruma (caro e crescendo). O critério certo é tendência, e o agente diz qual critério usou. |
| 5 | Produto com maior margem | **Não dá para calcular** | Não existe custo em nenhum arquivo. O agente explica, pede o custo e não inventa número. |

### Decisões que valem explicar na entrevista

- **Faturamento = líquido de desconto** (`quantidade × preço × (1 − desconto)`), porque é o que entrou no caixa. O bruto existe como opção. O desconto no arquivo é fração (0,20), não R$.
- **Loja madura = abriu antes do primeiro dia do período.** A comparação é estrita: a Moinhos abriu em 01/09 e vendeu setembro inteiro, mas setembro é o mês de inauguração (rampa, sem histórico). Toda comparação devolve as duas visões, e as instruções mandam usar "mesmas lojas" como resposta principal.
- **Black Friday no domínio, não no prompt.** O período (23 a 29/11) é uma constante; o desconto médio (~22% contra ~0,8% no resto) é medido dos dados. As tools devolvem `avisos` quando o período toca a Black Friday ou uma loja nova.
- **Dinheiro sem erro de ponto flutuante.** Somar 1.225 vendas em `number` dava R$ 501.138,01; o valor exato é 501.138,015 e o gabarito arredonda para ,02. A soma é feita em inteiros de 1/10.000 de real e arredondada só no fim (`somarReais`).
- **Datas como texto ISO.** Comparar `"2026-11-23" <= data` é exato e não sofre com fuso horário, ao contrário de `new Date()`.
- **CSVs embutidos no bundle** com `import ... from "data/vendas.csv?raw"`. Em produção não há leitura de disco, então não existe caminho de arquivo para dar errado na Vercel.
- **Nomes resolvidos no código.** "curitiba", "cadeira flex" e "Batel" viram as entidades certas, sem acento e com nome parcial. Se o nome for ambíguo ou não existir, a tool devolve erro listando as opções e o modelo tenta de novo.
- **Pergunta vaga: critério declarado.** As instruções mandam escolher um critério razoável, dizer qual foi e responder, em vez de devolver uma pergunta.
- **Gemini direto no Google.** O modelo usa a chave do Google AI Studio (`@ai-sdk/google`), que tem plano gratuito. Para usar o Vercel AI Gateway, basta trocar o modelo por `"google/gemini-3.5-flash-lite"` em `agent/agent.ts`.
- **Respostas estáveis.** O Google recomenda manter a temperatura padrão (1,0) no Gemini 3, porque abaixar pode fazer o modelo entrar em loop. Por isso a consistência vem de outro lugar: os números são determinísticos, as instruções fixam critério e formato, e cada pergunta tem um teto de 5 consultas em código (`agent/lib/limite.ts`). Passado o teto, a ferramenta recusa e manda o modelo responder com o que já tem.
- **Custo controlado.** `limits.sessionUsage` corta conversas que passam de 400 mil tokens de entrada ou 40 mil de saída, e o chat só fica público em produção com `ACME_CHAT_PUBLICO=1`.

## Rodar localmente

Requer Node.js 24 ou mais novo (o eve não roda no 22).

```powershell
npm install
```

```powershell
npm test
```

Para conversar com o agente, copie `.env.example` para `.env` e cole a chave do Google AI Studio (criada em https://aistudio.google.com/apikey):

```
GOOGLE_GENERATIVE_AI_API_KEY=sua-chave
```

```powershell
npm run dev
```

`npm run dev` abre o terminal do eve. Para o chat web, rode `npm run dev:all` (precisa da CLI da Vercel). As avaliações com o modelo real rodam com `npm run eval`: cada uma das 5 perguntas é feita de 3 jeitos diferentes, e todas precisam chegar ao mesmo número. `npm run eval:repetido` roda tudo 3 vezes para medir se a resposta se repete (são 45 conversas, então gasta mais cota).

## Deploy na Vercel

1. Envie o código para o GitHub (`git push`).
2. Na Vercel, **Add New → Project**, importe o repositório `acme-agente-comercial` e mantenha a pasta raiz. O `vercel.ts` já descreve o agente e o chat web.
3. Em **Settings → Environment Variables**, adicione:
   - `GOOGLE_GENERATIVE_AI_API_KEY`: a chave do Google AI Studio.
   - `ACME_CHAT_PUBLICO` = `1`, para o chat abrir sem login (os dados são fictícios).
4. Faça o deploy. Alternativa pela linha de comando: `npx eve deploy`.

## Estrutura

```
agent/            agente eve: modelo, instruções, tools e canal web
apps/web/         chat web (Next.js)
data/             lojas.csv, produtos.csv, vendas.csv
evals/            avaliações das 5 perguntas com o modelo real (eve eval)
src/domain/       tipos e regras de negócio
src/data/         leitura e validação dos CSVs
src/services/     cálculos
tests/            testes dos services contra o gabarito (Vitest)
```

## Limitações conhecidas

- Não há custo, estoque, metas nem dados de clientes. O agente diz isso em vez de estimar.
- Os dados cobrem só de 01/07 a 30/11/2026. Perguntas fora disso recebem um aviso.
- O modelo é pequeno e barato. Se ele escolher mal a tool em perguntas compostas, a troca é uma linha em `agent/agent.ts`.
