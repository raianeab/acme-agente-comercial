/**
 * Conferido com o gabarito calculado à parte em pandas (analise/gabarito.py).
 * Se um destes testes quebra, o agente responderia errado, qualquer que seja o modelo.
 */
import { describe, expect, it } from "vitest";
import { lerCsv } from "../src/data/csv";
import { criarRepositorio, repositorio } from "../src/data/repositorio";
import {
  diasNoMes,
  ehBlackFriday,
  faturamentoLiquido,
  lojaMaduraEm,
  mesesDoPeriodo,
  normalizar,
  somarReais,
  variacaoPct,
} from "../src/domain/regras";

const repo = repositorio();

describe("auditoria dos dados", () => {
  it("carrega o volume e o período esperados", () => {
    expect(repo.vendas).toHaveLength(10_989);
    expect(repo.lojas).toHaveLength(6);
    expect(repo.produtos).toHaveLength(20);
    expect(repo.cobertura).toEqual({ inicio: "2026-07-01", fim: "2026-11-30" });
  });

  it("lê nome com vírgula entre aspas", () => {
    expect(repo.produtos.find((p) => p.id === "P16")?.nome).toBe("Tapete Sala 2x2,5 Cru");
  });
});

describe("regras de domínio", () => {
  it("faturamento líquido aplica o desconto como fração", () => {
    expect(faturamentoLiquido({ quantidade: 2, precoUnitario: 100, descontoPct: 0.25 })).toBe(150);
  });

  it("Black Friday é de 23 a 29/11, inclusive", () => {
    expect(ehBlackFriday("2026-11-22")).toBe(false);
    expect(ehBlackFriday("2026-11-23")).toBe(true);
    expect(ehBlackFriday("2026-11-29")).toBe(true);
    expect(ehBlackFriday("2026-11-30")).toBe(false);
  });

  it("loja madura: abriu antes do primeiro dia do período (mês de inauguração não conta)", () => {
    const loja = { id: "L06", nome: "x", cidade: "x", uf: "RS", dataAbertura: "2026-09-01" };
    expect(lojaMaduraEm(loja, { inicio: "2026-09-01", fim: "2026-09-30" })).toBe(false);
    expect(lojaMaduraEm(loja, { inicio: "2026-10-01", fim: "2026-10-31" })).toBe(true);
    expect(lojaMaduraEm(loja, { inicio: "2026-08-01", fim: "2026-10-31" })).toBe(false);
  });

  it("calendário", () => {
    expect(diasNoMes("2026-09")).toBe(30);
    expect(diasNoMes("2026-10")).toBe(31);
    expect(mesesDoPeriodo({ inicio: "2026-11-15", fim: "2027-01-02" })).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });

  it("variação sobre zero é null, não Infinity", () => {
    expect(variacaoPct(0, 10)).toBeNull();
  });

  it("normaliza acentos e caixa", () => {
    expect(normalizar("  Luminária  de MESA ")).toBe("luminaria de mesa");
  });

  it("soma em reais sem erro de ponto flutuante (arredonda meio para cima)", () => {
    expect(somarReais([0.1, 0.2])).toBe(0.3);
    expect(somarReais([501_138.0, 0.015])).toBe(501_138.02);
  });
});

describe("csv", () => {
  it("aceita aspas, aspas escapadas e CRLF", () => {
    expect(lerCsv('a,b\r\n"x, y","diz ""oi"""\r\n')).toEqual([{ a: "x, y", b: 'diz "oi"' }]);
  });
});

describe("validação do repositório", () => {
  it("recusa venda com produto sem cadastro", () => {
    expect(() =>
      criarRepositorio({
        lojas: "id_loja,nome,cidade,uf,data_abertura\nL1,A,B,SP,2020-01-01\n",
        produtos: "id_produto,nome,categoria,preco_tabela\n",
        vendas:
          "id_venda,data,id_loja,id_produto,quantidade,preco_unitario,desconto_pct\nV1,2026-01-01,L1,P9,1,1,0\n",
      }),
    ).toThrow(/produto inexistente/);
  });
});
