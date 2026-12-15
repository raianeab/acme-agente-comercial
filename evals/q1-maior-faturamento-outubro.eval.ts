import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

// A mesma pergunta escrita de jeitos diferentes precisa dar a mesma resposta.
const variacoes = [
  "Qual loja teve o maior faturamento em outubro?",
  "Em outubro, qual loja da ACME mais faturou?",
  "Me diz a loja campeã de vendas em reais no mês de outubro.",
];

export default variacoes.map((pergunta) =>
  defineEval({
    description: `Q1: loja com maior faturamento em outubro (ACME Paulista, R$ 501.138,02). "${pergunta}"`,
    async test(t) {
      const turn = await t.send(pergunta);
      t.succeeded();
      t.calledTool("consultar_vendas");
      t.check(turn.reply, includes(/Paulista/i));
      t.check(turn.reply, includes(/501[.,]?138/));
    },
  }),
);
