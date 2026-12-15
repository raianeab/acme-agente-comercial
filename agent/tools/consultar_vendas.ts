import { defineTool } from "eve/tools";
import { repositorio } from "../../src/data/repositorio";
import { consultarVendas } from "../../src/services/vendas";
import { esquemaFiltros, esquemaPeriodo, z } from "../lib/esquemas";
import { registrarChamada } from "../lib/limite";

export default defineTool({
  description:
    "Soma faturamento (líquido e bruto), desconto, unidades e número de vendas da rede ACME num período, " +
    "com filtros por loja, cidade, categoria e produto e agrupamento por até duas dimensões. " +
    "Use para rankings (qual loja faturou mais), totais e contagem de unidades. " +
    "Quando o período inclui a Black Friday (23 a 29/11), cada linha já vem dividida entre essa semana e o resto do período.",
  inputSchema: z.object({
    periodo: esquemaPeriodo.optional().describe("Omitido = todo o período dos dados."),
    filtros: esquemaFiltros.optional(),
    agrupar_por: z
      .array(z.enum(["loja", "cidade", "categoria", "produto", "mes"]))
      .max(2)
      .optional()
      .describe("Dimensões do agrupamento. Vazio = só o total."),
    ordenar_por: z
      .enum(["faturamento_liquido", "faturamento_bruto", "unidades"])
      .optional()
      .describe("Padrão: faturamento_liquido, do maior para o menor."),
    separar_black_friday: z.boolean().optional(),
    limite: z.number().int().min(1).max(200).optional(),
  }),
  async execute(input, ctx) {
    registrarChamada(ctx);
    return consultarVendas(repositorio(), {
      periodo: input.periodo,
      filtros: input.filtros,
      agruparPor: input.agrupar_por,
      ordenarPor: input.ordenar_por,
      separarBlackFriday: input.separar_black_friday,
      limite: input.limite,
    });
  },
});
