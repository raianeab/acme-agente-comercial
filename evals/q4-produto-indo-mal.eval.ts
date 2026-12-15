import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description: "Q4: produto indo mal (Luminária de Mesa Arco), declarando o critério.",
  async test(t) {
    const turn = await t.send("Qual produto está indo mal?");
    t.succeeded();
    t.calledTool("tendencia_produtos");
    t.check(turn.reply, includes(/Lumin[aá]ria de Mesa Arco/i));
    t.judge(
      "A resposta declara explicitamente o critério usado para definir 'indo mal' (por exemplo, queda de unidades mês a mês).",
    );
  },
});
