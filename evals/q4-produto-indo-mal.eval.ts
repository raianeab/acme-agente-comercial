import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

// A mesma pergunta escrita de jeitos diferentes precisa dar a mesma resposta.
const variacoes = [
  "Qual produto está indo mal?",
  "Tem algum produto vendendo cada vez menos?",
  "Qual item do catálogo está com o pior desempenho?",
];

export default variacoes.map((pergunta) =>
  defineEval({
    description: `Q4: produto indo mal (Luminária de Mesa Arco, 397 para 101 unidades), com o critério declarado. "${pergunta}"`,
    async test(t) {
      const turn = await t.send(pergunta);
      t.succeeded();
      t.calledTool("tendencia_produtos");
      t.check(turn.reply, includes(/Lumin[aá]ria de Mesa Arco/i));
      t.judge(
        "A resposta declara explicitamente o critério usado para definir 'indo mal' (por exemplo, queda de unidades mês a mês).",
      );
    },
  }),
);
