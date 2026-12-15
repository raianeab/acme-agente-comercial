/**
 * Conferido com o gabarito calculado à parte em pandas (analise/gabarito.py).
 * Se um destes testes quebra, o agente responderia errado, qualquer que seja o modelo.
 */
import { describe, expect, it } from "vitest";
import { repositorio } from "../src/data/repositorio";
import { compararPeriodos } from "../src/services/comparacao";

const repo = repositorio();

describe("Q2: categoria que mais cresceu de setembro para outubro", () => {
  const r = compararPeriodos(repo, {
    base: { mes: "2026-09" },
    comparacao: { mes: "2026-10" },
    agruparPor: "categoria",
  });
  const linha = (visao: typeof r.todas_as_lojas, g: string) =>
    visao.linhas.find((l) => l.grupo === g)!;

  it("Cadeiras lidera em todas as visões", () => {
    expect(r.todas_as_lojas.maior_variacao_pct).toBe("Cadeiras");
    expect(r.todas_as_lojas.maior_variacao_abs).toBe("Cadeiras");
    expect(r.mesmas_lojas.maior_variacao_pct).toBe("Cadeiras");
    expect(r.mesmas_lojas.maior_variacao_abs).toBe("Cadeiras");
  });

  it("números de Cadeiras: +16,6% (todas), +17,7% (mesmas lojas), +12,8% por dia", () => {
    const todas = linha(r.todas_as_lojas, "Cadeiras");
    expect(todas.variacao_pct).toBe(16.6);
    expect(todas.variacao_abs).toBeCloseTo(62_700.47, 1);
    expect(todas.variacao_pct_por_dia).toBe(12.8);
    expect(linha(r.mesmas_lojas, "Cadeiras").variacao_pct).toBe(17.7);
  });

  it("exclui a ACME Moinhos (aberta em 01/09) da visão mesmas lojas", () => {
    expect(r.mesmas_lojas.lojas_excluidas.map((l) => l.loja)).toEqual([
      "ACME Moinhos (Porto Alegre)",
    ]);
    expect(r.avisos.join(" ")).toMatch(
      /Cite na resposta: a ACME Moinhos \(Porto Alegre\) ficou fora da comparação de mesmas lojas/,
    );
  });

  it("Mesas muda de sinal sem a loja nova (+0,5% → −4,2%)", () => {
    expect(linha(r.todas_as_lojas, "Mesas").variacao_pct).toBe(0.5);
    expect(linha(r.mesmas_lojas, "Mesas").variacao_pct).toBe(-4.2);
  });

  it("em unidades Cadeiras também lidera (+11,2%)", () => {
    const u = compararPeriodos(repo, {
      base: { mes: "2026-09" },
      comparacao: { mes: "2026-10" },
      agruparPor: "categoria",
      metrica: "unidades",
    });
    expect(u.todas_as_lojas.maior_variacao_pct).toBe("Cadeiras");
    expect(u.todas_as_lojas.linhas.find((l) => l.grupo === "Cadeiras")?.variacao_pct).toBe(11.2);
  });
});
