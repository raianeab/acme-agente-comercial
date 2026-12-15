import { google } from "@ai-sdk/google";
import { defineEvalConfig } from "eve/evals";

export default defineEvalConfig({
  timeoutMs: 120_000,
  // Uma pergunta por vez, para não estourar o limite por minuto do plano gratuito do Gemini.
  maxConcurrency: 1,
  // O juiz dos t.judge(...) usa a mesma chave do Google AI Studio do agente.
  // Sem isso, o eve usaria o juiz padrão pelo Vercel AI Gateway, que pede outra chave.
  judge: { model: google.decisionModel("gemini-decision-1") },
});
