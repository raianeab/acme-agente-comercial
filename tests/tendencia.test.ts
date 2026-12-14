/**
 * Conferido com o gabarito calculado à parte em pandas (analise/gabarito.py).
 * Se um destes testes quebra, o agente responderia errado, qualquer que seja o modelo.
 */
import { describe, expect, it } from "vitest";
import { repositorio } from "../src/data/repositorio";
import { tendenciaProdutos } from "../src/services/tendencia";
import { consultarVendas } from "../src/services/vendas";

const repo = repositorio();

describe("Q4: produto indo mal", () => {
  const r = tendenciaProdutos(repo);
  const arco = r.produtos[0];

  it("a pior tendência é a Luminária de Mesa Arco (397 → 101 un.)", () => {
    expect(arco.produto).toBe("Luminária de Mesa Arco");
    expect(Object.values(arco.serie)).toEqual([397, 299, 214, 159, 101]);
    expect(arco.variacao_pct).toBe(-74.6);
    expect(arco.variacao_pct_antes_da_black_friday).toBe(-59.9);
    expect(arco.caiu_em_todos_os_meses).toBe(true);
  });

  it("usa só lojas maduras e declara o critério", () => {
    expect(r.lojas_excluidas).toHaveLength(1);
    expect(r.lojas_excluidas[0]).toMatch(/Moinhos/);
    expect(r.criterio).toMatch(/2026-07 a 2026-11/);
  });

  it("nenhum outro produto caiu em todos os meses", () => {
    expect(r.produtos.filter((p) => p.caiu_em_todos_os_meses).map((p) => p.produto)).toEqual([
      "Luminária de Mesa Arco",
    ]);
  });

  it("critérios ingênuos apontam produtos que não estão indo mal", () => {
    const fat = consultarVendas(repo, { agruparPor: ["produto"] });
    expect(fat.linhas[fat.linhas.length - 1].grupo.produto).toBe("Cesto Organizador Palha");
    const un = consultarVendas(repo, { agruparPor: ["produto"], ordenarPor: "unidades" });
    expect(un.linhas[un.linhas.length - 1].grupo.produto).toBe("Sofá Retrátil Bruma");
  });
});
