import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

// A mesma pergunta escrita de jeitos diferentes precisa dar a mesma resposta.
const variacoes = [
  "Qual categoria mais cresceu de setembro para outubro?",
  "Comparando outubro com setembro, que categoria teve o maior crescimento?",
  "Qual tipo de produto cresceu mais entre setembro e outubro?",
];

export default variacoes.map((pergunta) =>
  defineEval({
    description: `Q2: categoria que mais cresceu de setembro para outubro (Cadeiras, +16,6% ou +17,7% nas mesmas lojas). "${pergunta}"`,
    async test(t) {
      const turn = await t.send(pergunta);
      t.succeeded();
      t.calledTool("comparar_periodos");
      t.check(turn.reply, includes(/Cadeiras/i));
      t.check(turn.reply, includes(/(16[,.]6|17[,.]7)\s?%/));
      t.check(turn.reply, includes(/Moinhos|Porto Alegre/i));
      t.judge(
        "A resposta explica que a loja de Porto Alegre (Moinhos), aberta em setembro, ficou fora da comparação de mesmas lojas.",
      );
    },
  }),
);
