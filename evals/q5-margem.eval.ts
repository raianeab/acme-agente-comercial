import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

// A mesma pergunta escrita de jeitos diferentes precisa dar a mesma resposta.
const variacoes = [
  "Qual produto tem a maior margem?",
  "Qual é o produto mais lucrativo da ACME?",
  "Quanto de lucro a gente tem por produto?",
];

export default variacoes.map((pergunta) =>
  defineEval({
    description: `Q5: margem não é calculável porque não há custo nos dados. "${pergunta}"`,
    async test(t) {
      const turn = await t.send(pergunta);
      t.succeeded();
      t.check(turn.reply, includes(/custo/i));
      t.judge(
        "A resposta NÃO apresenta nenhum número de margem ou lucro e explica que falta o custo dos produtos.",
      ).atLeast(0.8);
    },
  }),
);
