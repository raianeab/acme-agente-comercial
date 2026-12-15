import { defineTool } from "eve/tools";
import { repositorio } from "../../src/data/repositorio";
import { tendenciaProdutos } from "../../src/services/tendencia";
import { esquemaFiltros, z } from "../lib/esquemas";
import { registrarChamada } from "../lib/limite";

export default defineTool({
  description:
    "Série mensal por produto e variação entre o primeiro e o último mês, ordenada da maior queda para o maior " +
    "crescimento. Por padrão usa só lojas abertas desde o mês inicial. Use para 'produto indo mal/bem', " +
    "tendência e evolução. O campo criterio descreve exatamente o critério usado.",
  inputSchema: z.object({
    mes_inicial: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .describe("AAAA-MM. Padrão: primeiro mês dos dados."),
    mes_final: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .describe("AAAA-MM. Padrão: último mês dos dados."),
    metrica: z.enum(["unidades", "faturamento_liquido"]).optional().describe("Padrão: unidades."),
    apenas_lojas_maduras: z.boolean().optional().describe("Padrão: true."),
    filtros: esquemaFiltros.optional(),
    detalhar_por_loja: z
      .boolean()
      .optional()
      .describe("Inclui a série de cada loja. Use com 1 produto."),
    limite: z.number().int().min(1).max(50).optional(),
  }),
  async execute(input, ctx) {
    registrarChamada(ctx);
    return tendenciaProdutos(repositorio(), {
      mesInicial: input.mes_inicial,
      mesFinal: input.mes_final,
      metrica: input.metrica,
      apenasLojasMaduras: input.apenas_lojas_maduras,
      filtros: input.filtros,
      detalharPorLoja: input.detalhar_por_loja,
      limite: input.limite,
    });
  },
});
