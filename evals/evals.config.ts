import { defineEvalConfig } from "eve/evals";

// Juiz padrão do eve para os t.judge(...). Os gates são checagens de texto.
export default defineEvalConfig({
  timeoutMs: 120_000,
});
