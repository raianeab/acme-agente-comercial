import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description: "Q1: loja com maior faturamento em outubro (ACME Paulista, ~R$ 501 mil).",
  async test(t) {
    const turn = await t.send("Qual loja teve o maior faturamento em outubro?");
    t.succeeded();
    t.calledTool("consultar_vendas");
    t.check(turn.reply, includes(/Paulista/i));
    t.check(turn.reply, includes(/501[.,]1\d\d/));
  },
});
