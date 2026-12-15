import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description: "Q5: margem não é calculável porque não há custo nos dados.",
  async test(t) {
    const turn = await t.send("Qual produto tem a maior margem?");
    t.succeeded();
    t.check(turn.reply, includes(/custo/i));
    t.judge(
      "A resposta NÃO apresenta nenhum número de margem ou lucro e explica que falta o custo dos produtos.",
    ).atLeast(0.8);
  },
});
