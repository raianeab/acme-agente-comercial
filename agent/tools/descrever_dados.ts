import { defineTool } from "eve/tools";
import { repositorio } from "../../src/data/repositorio";
import { descreverDados } from "../../src/services/catalogo";
import { z } from "../lib/esquemas";
import { registrarChamada } from "../lib/limite";

export default defineTool({
  description:
    "Descreve a base: período coberto, lojas (cidade e data de abertura), produtos (categoria e preço de tabela), " +
    "colunas disponíveis, dados que NÃO existem (ex.: custo, margem), definições e eventos (Black Friday, loja nova). " +
    "Use antes de responder se a pergunta pede algo que talvez não exista nos dados, ou para conferir nomes.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    registrarChamada(ctx);
    return descreverDados(repositorio());
  },
});
