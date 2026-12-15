/** Esquemas zod compartilhados pelas tools. */
import { z } from "zod";

export { z };

export const esquemaPeriodo = z
  .object({
    mes: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .describe("Mês inteiro, AAAA-MM (ex.: 2026-10). Tem prioridade sobre inicio/fim."),
    inicio: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Data inicial inclusiva, AAAA-MM-DD."),
    fim: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Data final inclusiva, AAAA-MM-DD."),
  })
  .describe("Período. Use mes para um mês inteiro, ou inicio/fim.");

export const esquemaFiltros = z
  .object({
    lojas: z.array(z.string()).optional().describe("Nome, id (L01) ou cidade da loja."),
    cidades: z.array(z.string()).optional(),
    categorias: z.array(z.string()).optional(),
    produtos: z
      .array(z.string())
      .optional()
      .describe("Nome ou id (P02). Aceita nome parcial e sem acento, se não for ambíguo."),
  })
  .describe(
    "Filtros. Nomes são resolvidos contra o cadastro; se não casarem, o erro lista as opções.",
  );
