# ACME: exploração dos dados e gabarito das 5 perguntas

Calculado com pandas, fora do agente (`gabarito.py`; saída completa em `gabarito_saida.txt`).
**Definição de faturamento:** `quantidade × preco_unitario × (1 − desconto_pct)`, ou seja, faturamento líquido de desconto.

## 1. Auditoria de qualidade

Os dados estão **limpos**. Os pontos de atenção estão nas regras de negócio, não na qualidade dos dados.

| Verificação | Resultado |
|---|---|
| Linhas / período | 10.989 vendas, 01/07/2026 a 30/11/2026 |
| Nulos, IDs duplicados, linhas duplicadas, chave data+loja+produto repetida | 0 |
| Quantidade ≤ 0 | 0 (vai de 1 a 19) |
| Lojas ou produtos sem cadastro | 0 |
| Nomes de produto com grafia diferente | não existem: as vendas usam só `id_produto` |
| `preco_unitario` ≠ preço de tabela | 0. O preço em vendas **é sempre o de tabela**; o preço praticado é `preco × (1 − desconto)` |
| Formato do desconto | **fração** (0, 0,05, 0,10 … 0,30), não R$ nem % inteiro |
| Venda antes da abertura da loja | 0 |
| Meses completos | sim, todos os dias de jul–nov em todas as lojas (L06 a partir de 01/09) |
| Produto lançado no meio do período | nenhum; todos vendem desde julho (na L06, desde setembro) |

**Achados que mudam respostas:**

- **L06 ACME Moinhos (Porto Alegre) abriu em 01/09/2026.** Não tem julho/agosto. Qualquer comparação entre meses que inclua a L06 mistura "crescimento" com "loja nova".
- **Black Friday de 23 a 29/11** (segunda a domingo; a sexta foi 27/11). O desconto médio sobe de ~0,8% para ~22%, e as unidades por dia quase dobram (159 → 294). Em novembro, faturamento bruto (R$ 2,56 mi) e líquido (R$ 2,30 mi) divergem em ~10%. Fora dessa semana, o desconto quase não existe.
- Meses têm tamanhos diferentes (set 30 dias, out 31), o que mexe ~3 p.p. no crescimento percentual.

## 2. Pontos de atenção nos dados

| Hipótese | Veredito |
|---|---|
| Faturamento: preço de tabela ou praticado? Desconto em % ou R$? | **Confirmada como ponto a definir**, mas não muda o vencedor da Q1. Desconto é fração; preço é o de tabela. |
| Crescimento absoluto × percentual; loja nova distorce | **Confirmada que importa** para as categorias de baixo (Mesas muda de sinal), **mas não muda o vencedor** (Cadeiras ganha em todas as variantes). |
| Grafia, mais de uma loja em Curitiba, duplicatas, novembro incompleto | **Descartada.** Uma loja (L05 Batel), sem duplicatas, novembro completo. O detalhe real é a Black Friday dentro de novembro. |
| "Indo mal" é ambígua | **Confirmada**, mas há um sinal claríssimo: Luminária de Mesa Arco. |
| Margem exige custo, que não existe | **Confirmada.** Não há coluna de custo em nenhum arquivo. |

## 3. Gabarito

### Q1. Maior faturamento em outubro/2026 → **ACME Paulista (L01, São Paulo): R$ 501.138,02**

| Loja | Faturamento líquido | Bruto | Unidades |
|---|---:|---:|---:|
| L01 Paulista | 501.138,02 | 505.520,20 | 1.225 |
| L03 Barra | 459.911,33 | 464.529,50 | 1.089 |
| L04 Savassi | 323.798,58 | 326.690,20 | 825 |
| L02 Campinas | 287.598,52 | 289.341,50 | 642 |
| L05 Batel | 260.054,02 | 262.742,10 | 625 |
| L06 Moinhos | 219.706,78 | 222.081,40 | 539 |

Robusta: ganha em líquido, bruto e unidades, e lidera em todos os meses. Esta é a pergunta "fácil" que serve de controle.

### Q2. Maior crescimento set → out → **Cadeiras**

| Categoria | Set | Out | Var. R$ | Var. % | Var. % por dia | Var. % sem L06 |
|---|---:|---:|---:|---:|---:|---:|
| **Cadeiras** | 378.561 | 441.262 | **+62.700** | **+16,6%** | **+12,8%** | **+17,7%** |
| Sofás | 418.035 | 464.091 | +46.056 | +11,0% | +7,4% | +10,4% |
| Decoração | 323.596 | 355.846 | +32.251 | +10,0% | +6,4% | +10,0% |
| Cozinha | 232.107 | 245.781 | +13.674 | +5,9% | +2,5% | +8,9% |
| Mesas | 380.511 | 382.361 | +1.850 | +0,5% | −2,8% | **−4,2%** |
| Iluminação | 176.203 | 162.867 | −13.336 | −7,6% | −10,6% | −9,4% |

Cadeiras ganha em todas as variantes (absoluto, %, por dia, sem L06, e em unidades: +11,2%). O que a definição muda: **Mesas** "cresce" só por causa da L06 (sem ela cai 4,2%). Quase todo o crescimento de Cadeiras vem da **Cadeira Escritório Flex** (+R$ 46 mil dos R$ 62,7 mil). Sofás oscila por causa de poucas unidades caras (o Sofá Retrátil Bruma foi de 19 para 32 unidades), então é volátil.

### Q3. Cadeira Escritório Flex, Curitiba, novembro → **39 unidades**

Curitiba = só a L05 ACME Batel. 18 vendas em novembro: **15 unidades de 1 a 22/11 e 24 na Black Friday (23–29/11)**. Histórico: jul 23, ago 16, set 16, out 27, nov 39. Vale o agente citar que 60% de novembro veio da semana de promoção.

### Q4. Produto indo mal → **Luminária de Mesa Arco (P10)**

Unidades nas lojas L01–L05 (sem a L06, para não mascarar):

| Mês | jul | ago | set | out | nov |
|---|---:|---:|---:|---:|---:|
| Luminária de Mesa Arco | 397 | 299 | 214 | 159 | 101 |

- Queda de **−60% de julho a outubro** e −75% até novembro, **mês a mês no total e em todas as 6 lojas** (só L02 e L05 ficaram estáveis em um mês), e caiu **até em novembro, com Black Friday**, quando todo o resto subiu.
- O preço é fixo e o desconto dela é baixo (~1,5%), então não é efeito de preço ou promoção.
- Faturamento: R$ 74,6 mil em julho para R$ 19,8 mil em novembro. É também o que puxa Iluminação para baixo na Q2.
- O segundo pior é muito longe: Mesa de Centro Ripada, −10% jul→out, e se recupera em novembro.

**Armadilhas de critério:** "menor faturamento no período" aponta o Cesto Organizador Palha (R$ 213 mil), que é barato e está estável. "Menor volume" aponta o Sofá Retrátil Bruma (115 unidades), que custa R$ 4.890 e é dos que mais cresceram. Nenhum dos dois está "indo mal". O critério certo é **tendência**, e o agente deve dizer que usou esse critério.

### Q5. Mais margem → **não dá para calcular com esses dados**

Não existe custo em `produtos.csv` nem em `vendas.csv`, e margem = preço − custo. O agente não deve inventar número. Resposta recomendada: dizer isso, pedir o custo (ou markup por categoria) e oferecer aproximações **rotuladas como tal**:

| Aproximação | Produto | Valor |
|---|---|---|
| Maior faturamento líquido no período | Cadeira Escritório Flex | R$ 901.786,90 (9,3% do total) |
| Maior preço unitário (ticket) | Sofá Retrátil Bruma | R$ 4.890,00 |
| Menor desconto efetivo (preserva mais o preço de tabela) | Luminária de Mesa Arco | 1,5% (mas é o produto em queda; e jul–out todos ficam entre 0,6% e 1,2%) |

O "menor desconto" é uma armadilha dentro da armadilha: quem menos dá desconto é justamente o produto que está indo mal, porque ninguém comprou na Black Friday. Isso não é margem.

## 4. Implicações para o agente

1. **Tool de faturamento** com parâmetro `bruto|liquido` (padrão líquido), agrupamento e filtros de período, loja, categoria, produto.
2. **Tool de comparação de períodos** que devolve absoluto, %, % por dia e a versão "mesmas lojas" (exclui lojas que não existiam no período base).
3. **Tool de tendência por produto** (série mensal e variação), para a Q4.
4. **Tool de metadados** que lista colunas existentes e diz explicitamente que não há custo (Q5).
5. `instructions.md`: definir faturamento, avisar sobre a abertura da L06 e a Black Friday de 23–29/11, mandar sempre declarar o critério usado.
