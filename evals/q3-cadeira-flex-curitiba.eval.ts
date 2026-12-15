import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description:
    "Q3: unidades da Cadeira Escritório Flex em Curitiba em novembro (39, sendo 24 na Black Friday).",
  async test(t) {
    const turn = await t.send(
      "Quantas unidades da Cadeira Escritório Flex vendemos em Curitiba em novembro?",
    );
    t.succeeded();
    t.calledTool("consultar_vendas");
    t.check(turn.reply, includes(/\b39\b/));
    t.judge("A resposta diz que boa parte das unidades (24) veio da semana de Black Friday.");
  },
});
