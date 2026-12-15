/**
 * Conferido com o gabarito calculado à parte em pandas (analise/gabarito.py).
 * Se um destes testes quebra, o agente responderia errado, qualquer que seja o modelo.
 */
import { describe, expect, it } from "vitest";
import { criarRepositorio, repositorio } from "../src/data/repositorio";
import { ErroDeConsulta, resolverFiltros } from "../src/services/comum";
import { consultarVendas } from "../src/services/vendas";

const repo = repositorio();

describe("totais", () => {
  it("totais mensais batem (líquido)", () => {
    const r = consultarVendas(repo, { agruparPor: ["mes"] });
    const porMes = Object.fromEntries(r.linhas.map((l) => [l.grupo.mes, l.faturamento_liquido]));
    expect(porMes["2026-07"]).toBeCloseTo(1_731_923.72, 1);
    expect(porMes["2026-10"]).toBeCloseTo(2_052_207.24, 1);
    expect(porMes["2026-11"]).toBeCloseTo(2_304_859.78, 1);
  });
});

describe("Q1: loja com maior faturamento em outubro", () => {
  const r = consultarVendas(repo, { periodo: { mes: "2026-10" }, agruparPor: ["loja"] });

  it("é a ACME Paulista com R$ 501.138,02", () => {
    expect(r.linhas[0].grupo.loja).toBe("ACME Paulista");
    expect(r.linhas[0].faturamento_liquido).toBeCloseTo(501_138.02, 2);
    expect(r.linhas[0].faturamento_bruto).toBeCloseTo(505_520.2, 2);
    expect(r.linhas[0].unidades).toBe(1_225);
  });

  it("ordem completa do ranking", () => {
    expect(r.linhas.map((l) => l.grupo.loja)).toEqual([
      "ACME Paulista",
      "ACME Barra",
      "ACME Savassi",
      "ACME Campinas",
      "ACME Batel",
      "ACME Moinhos",
    ]);
  });

  it("a Paulista também lidera no bruto (resposta robusta à definição)", () => {
    const bruto = consultarVendas(repo, {
      periodo: { mes: "2026-10" },
      agruparPor: ["loja"],
      ordenarPor: "faturamento_bruto",
    });
    expect(bruto.linhas[0].grupo.loja).toBe("ACME Paulista");
  });
});

describe("Q3: Cadeira Escritório Flex em Curitiba em novembro", () => {
  const r = consultarVendas(repo, {
    periodo: { mes: "2026-11" },
    filtros: { cidades: ["curitiba"], produtos: ["cadeira escritorio flex"] },
    separarBlackFriday: true,
  });

  it("39 unidades, 24 na Black Friday e 15 fora", () => {
    expect(r.total.unidades).toBe(39);
    expect(r.total.numero_vendas).toBe(18);
    expect(r.linhas[0].black_friday?.unidades).toBe(24);
    expect(r.linhas[0].fora_da_black_friday?.unidades).toBe(15);
  });

  it("resolve nomes sem acento e avisa sobre a Black Friday", () => {
    expect(r.filtros_aplicados).toEqual({
      cidades: ["Curitiba"],
      produtos: ["Cadeira Escritório Flex"],
    });
    expect(r.avisos.join(" ")).toMatch(/Black Friday/);
  });

  it("separa a Black Friday sozinho e manda citar 24 de 39", () => {
    const semPedir = consultarVendas(repo, {
      periodo: { mes: "2026-11" },
      filtros: { cidades: ["curitiba"], produtos: ["cadeira escritorio flex"] },
    });
    expect(semPedir.linhas[0].black_friday?.unidades).toBe(24);
    expect(semPedir.avisos.join(" ")).toMatch(
      /Cite na resposta: do total de 39 unidades, 24 .*Black Friday e 15/,
    );
  });

  it("filtrar pela loja (Batel) dá o mesmo número", () => {
    const porLoja = consultarVendas(repo, {
      periodo: { mes: "2026-11" },
      filtros: { lojas: ["Batel"], produtos: ["Flex"] },
    });
    expect(porLoja.total.unidades).toBe(39);
  });

  it("série histórica: 23, 16, 16, 27, 39", () => {
    const s = consultarVendas(repo, {
      filtros: { lojas: ["L05"], produtos: ["P02"] },
      agruparPor: ["mes"],
    });
    expect(s.linhas.map((l) => l.unidades)).toEqual([23, 16, 16, 27, 39]);
  });
});

describe("repositório e filtros com dados mínimos", () => {
  const mini = criarRepositorio({
    lojas:
      "id_loja,nome,cidade,uf,data_abertura\nL1,ACME Centro,São Paulo,SP,2020-01-01\nL2,ACME Sul,São Paulo,SP,2020-01-01\n",
    produtos:
      "id_produto,nome,categoria,preco_tabela\nP1,Cadeira A,Cadeiras,100\nP2,Cadeira B,Cadeiras,200\n",
    vendas:
      "id_venda,data,id_loja,id_produto,quantidade,preco_unitario,desconto_pct\n" +
      "V1,2026-11-24,L1,P1,1,100,0.5\nV2,2026-11-10,L2,P2,2,200,0\n",
  });

  it("nome ambíguo vira erro com as opções", () => {
    expect(() => resolverFiltros(mini, { produtos: ["cadeira"] })).toThrow(ErroDeConsulta);
    expect(() => resolverFiltros(mini, { produtos: ["cadeira"] })).toThrow(/Cadeira A; Cadeira B/);
  });

  it("nome inexistente lista o que existe", () => {
    expect(() => resolverFiltros(mini, { cidades: ["Recife"] })).toThrow(/São Paulo/);
  });

  it("separa Black Friday do resto", () => {
    const r = consultarVendas(mini, { separarBlackFriday: true });
    expect(r.linhas[0].black_friday?.faturamento_liquido).toBe(50);
    expect(r.linhas[0].fora_da_black_friday?.faturamento_liquido).toBe(400);
  });

  it("período fora dos dados gera aviso", () => {
    const r = consultarVendas(mini, { periodo: { mes: "2025-01" } });
    expect(r.avisos[0]).toMatch(/Não há vendas/);
  });
});
