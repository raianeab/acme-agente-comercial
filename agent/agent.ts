import { google } from "@ai-sdk/google";
import { defineAgent } from "eve";

export default defineAgent({
  // Gemini direto na API do Google (chave do Google AI Studio em
  // GOOGLE_GENERATIVE_AI_API_KEY), para ficar no plano gratuito do Gemini.
  // Para usar o Vercel AI Gateway, troque por: model: "google/gemini-3.5-flash-lite".
  model: google("gemini-3.5-flash-lite"),
  // Modelo fora do catálogo do AI Gateway: o eve precisa do tamanho do contexto
  // para decidir quando compactar a conversa.
  modelContextWindowTokens: 1_000_000,
  reasoning: "low",
  // Sem bash, arquivos, web_fetch nem web_search: o agente só responde com as
  // tools de agent/tools, que leem os dados da ACME. Nada de "pesquisar na web"
  // um número que tem que sair dos CSVs.
  defaultTools: false,
  limits: {
    // Teto por conversa, porque o chat web de demonstração pode ser público.
    // A API direta não informa custo em US$, então o limite é por tokens.
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 400_000 || window.outputTokens >= 40_000,
  },
});
