import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description:
    "Q2: categoria que mais cresceu de setembro para outubro (Cadeiras), considerando a loja nova.",
  async test(t) {
    const turn = await t.send("Qual categoria mais cresceu de setembro para outubro?");
    t.succeeded();
    t.calledTool("comparar_periodos");
    t.check(turn.reply, includes(/Cadeiras/i));
    t.check(turn.reply, includes(/1[67][,.]\d\s?%/));
    t.judge(
      "A resposta menciona que a loja de Porto Alegre (Moinhos) abriu em setembro e foi tratada na comparação.",
    );
  },
});
