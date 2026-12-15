/**
 * Conferido com o gabarito calculado à parte em pandas (analise/gabarito.py).
 * Se um destes testes quebra, o agente responderia errado, qualquer que seja o modelo.
 */
import { describe, expect, it } from "vitest";
import { repositorio } from "../src/data/repositorio";
import { descreverDados } from "../src/services/catalogo";

const repo = repositorio();

describe("Q5: margem", () => {
  const d = descreverDados(repo);

  it("não há coluna de custo em nenhum arquivo", () => {
    const colunas = [
      ...d.colunas_disponiveis.lojas,
      ...d.colunas_disponiveis.produtos,
      ...d.colunas_disponiveis.vendas,
    ];
    expect(colunas.some((c) => /custo|margem|lucro/i.test(c))).toBe(false);
    expect(d.dados_que_nao_existem[0]).toMatch(/custo/);
  });

  it("descreve a Black Friday com o desconto medido nos dados (~22%)", () => {
    const bf = d.eventos[0] as { desconto_medio_pct: number; desconto_medio_fora_pct: number };
    expect(bf.desconto_medio_pct).toBeGreaterThan(20);
    expect(bf.desconto_medio_pct).toBeLessThan(24);
    expect(bf.desconto_medio_fora_pct).toBeLessThan(2);
  });
});
