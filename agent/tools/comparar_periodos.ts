import { defineTool } from "eve/tools";
import { repositorio } from "../../src/data/repositorio";
import { compararPeriodos } from "../../src/services/comparacao";
import { esquemaFiltros, esquemaPeriodo, z } from "../lib/esquemas";
import { registrarChamada } from "../lib/limite";

export default defineTool({
  description:
    "Compara dois períodos (ex.: setembro x outubro) por loja, cidade, categoria ou produto. " +
    "Devolve variação absoluta, percentual e percentual por dia, em duas visões: todas_as_lojas e " +
    "mesmas_lojas (só lojas abertas antes dos dois períodos). Use para perguntas de crescimento ou queda.",
  inputSchema: z.object({
    base: esquemaPeriodo.describe("Período de referência (o mais antigo)."),
    comparacao: esquemaPeriodo.describe("Período comparado com a base."),
    agrupar_por: z.enum(["loja", "cidade", "categoria", "produto"]).optional(),
    metrica: z
      .enum(["faturamento_liquido", "faturamento_bruto", "unidades"])
      .optional()
      .describe("Padrão: faturamento_liquido."),
    filtros: esquemaFiltros.optional(),
  }),
  async execute(input, ctx) {
    registrarChamada(ctx);
    return compararPeriodos(repositorio(), {
      base: input.base,
      comparacao: input.comparacao,
      agruparPor: input.agrupar_por,
      metrica: input.metrica,
      filtros: input.filtros,
    });
  },
});
