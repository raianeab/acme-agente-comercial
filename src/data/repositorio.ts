/**
 * Repositório: a única camada que conhece os CSVs.
 *
 * Os arquivos entram no bundle com `?raw` (import de texto que o eve e o Vitest
 * entendem), então não há leitura de disco em produção nem caminho de arquivo
 * para dar errado na Vercel. Os dados são carregados e validados uma vez por
 * processo; o resto do sistema só enxerga objetos tipados.
 */
import lojasCsv from "../../data/lojas.csv?raw";
import produtosCsv from "../../data/produtos.csv?raw";
import vendasCsv from "../../data/vendas.csv?raw";
import { faturamentoBruto, faturamentoLiquido, mesDe } from "../domain/regras";
import type { Loja, Produto, Venda, VendaDetalhada } from "../domain/tipos";
import { lerCsv } from "./csv";

export interface FontesCsv {
  lojas: string;
  produtos: string;
  vendas: string;
}

export interface Repositorio {
  lojas: readonly Loja[];
  produtos: readonly Produto[];
  vendas: readonly VendaDetalhada[];
  /** Colunas que existem nos arquivos, para o agente saber o que NÃO existe (ex.: custo). */
  colunas: { lojas: string[]; produtos: string[]; vendas: string[] };
  /** Primeira e última data com venda. */
  cobertura: { inicio: string; fim: string };
}

export function criarRepositorio(fontes: FontesCsv): Repositorio {
  const lojasBrutas = lerCsv(fontes.lojas);
  const produtosBrutos = lerCsv(fontes.produtos);
  const vendasBrutas = lerCsv(fontes.vendas);

  const lojas: Loja[] = lojasBrutas.map((r) => ({
    id: r.id_loja,
    nome: r.nome,
    cidade: r.cidade,
    uf: r.uf,
    dataAbertura: data(r.data_abertura, "data_abertura"),
  }));

  const produtos: Produto[] = produtosBrutos.map((r) => ({
    id: r.id_produto,
    nome: r.nome,
    categoria: r.categoria,
    precoTabela: numero(r.preco_tabela, "preco_tabela"),
  }));

  const lojaPorId = new Map(lojas.map((l) => [l.id, l]));
  const produtoPorId = new Map(produtos.map((p) => [p.id, p]));

  const vendas: VendaDetalhada[] = vendasBrutas.map((r) => {
    const venda: Venda = {
      id: r.id_venda,
      data: data(r.data, "data"),
      idLoja: r.id_loja,
      idProduto: r.id_produto,
      quantidade: numero(r.quantidade, "quantidade"),
      precoUnitario: numero(r.preco_unitario, "preco_unitario"),
      descontoPct: numero(r.desconto_pct, "desconto_pct"),
    };
    const loja = lojaPorId.get(venda.idLoja);
    const produto = produtoPorId.get(venda.idProduto);
    if (!loja) throw new Error(`Venda ${venda.id} aponta para loja inexistente ${venda.idLoja}.`);
    if (!produto) {
      throw new Error(`Venda ${venda.id} aponta para produto inexistente ${venda.idProduto}.`);
    }
    if (venda.descontoPct < 0 || venda.descontoPct > 1) {
      throw new Error(`Venda ${venda.id}: desconto_pct deveria ser fração entre 0 e 1.`);
    }
    return {
      ...venda,
      mes: mesDe(venda.data),
      loja,
      produto,
      faturamentoBruto: faturamentoBruto(venda),
      faturamentoLiquido: faturamentoLiquido(venda),
    };
  });

  const datas = vendas.map((v) => v.data).sort();

  return {
    lojas,
    produtos,
    vendas,
    colunas: {
      lojas: Object.keys(lojasBrutas[0] ?? {}),
      produtos: Object.keys(produtosBrutos[0] ?? {}),
      vendas: Object.keys(vendasBrutas[0] ?? {}),
    },
    cobertura: { inicio: datas[0] ?? "", fim: datas[datas.length - 1] ?? "" },
  };
}

let cache: Repositorio | undefined;

/** Repositório com os CSVs do projeto, carregado uma única vez. */
export function repositorio(): Repositorio {
  cache ??= criarRepositorio({ lojas: lojasCsv, produtos: produtosCsv, vendas: vendasCsv });
  return cache;
}

function numero(valor: string, coluna: string): number {
  const n = Number(valor);
  if (valor === undefined || valor.trim() === "" || !Number.isFinite(n)) {
    throw new Error(`Valor numérico inválido em ${coluna}: "${valor}".`);
  }
  return n;
}

function data(valor: string, coluna: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor ?? "")) {
    throw new Error(`Data inválida em ${coluna}: "${valor}" (esperado AAAA-MM-DD).`);
  }
  return valor;
}
