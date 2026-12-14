import { defineAgent } from "eve";

export default defineAgent({
  // Gemini via Vercel AI Gateway (string de modelo = roteamento pelo Gateway).
  model: "google/gemini-3.5-flash-lite",
  reasoning: "low",
  // Sem bash, arquivos, web_fetch nem web_search: o agente só responde com as
  // tools de agent/tools, que leem os dados da ACME. Nada de "pesquisar na web"
  // um número que tem que sair dos CSVs.
  defaultTools: false,
  limits: {
    // Teto de custo por conversa, porque o chat web de demonstração é público.
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 400_000 || (window.costUsd ?? 0) >= 0.5,
  },
});
