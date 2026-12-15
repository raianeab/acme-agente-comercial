import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

// A mesma pergunta escrita de jeitos diferentes precisa dar a mesma resposta.
const variacoes = [
  "Quantas unidades da Cadeira Escritório Flex vendemos em Curitiba em novembro?",
  "Quantas cadeiras Flex a loja de Curitiba vendeu em novembro?",
  "Em novembro, quantas Cadeira Escritório Flex saíram na ACME Batel?",
];

export default variacoes.map((pergunta) =>
  defineEval({
    description: `Q3: Cadeira Escritório Flex em Curitiba em novembro (39 unidades, 24 na Black Friday). "${pergunta}"`,
    async test(t) {
      const turn = await t.send(pergunta);
      t.succeeded();
      t.calledTool("consultar_vendas");
      t.check(turn.reply, includes(/\b39\b/));
      t.check(turn.reply, includes(/\b24\b/));
      t.check(turn.reply, includes(/Black Friday/i));
      t.judge("A resposta diz que 24 das 39 unidades vieram da semana de Black Friday.");
    },
  }),
);
