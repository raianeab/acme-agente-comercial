/**
 * O que existe (e o que NÃO existe) nos dados. É a resposta honesta para
 * perguntas como "qual produto tem mais margem": não há custo em nenhum arquivo.
 */
import type { Repositorio } from "../data/repositorio";
import { BLACK_FRIDAY } from "../domain/regras";
import { estatisticaDesconto } from "./comum";
import { DEFINICAO_FATURAMENTO } from "./vendas";

export function descreverDados(repo: Repositorio) {
  const categorias = [...new Set(repo.produtos.map((p) => p.categoria))];
  const lojasNovas = repo.lojas.filter((l) => l.dataAbertura > repo.cobertura.inicio);
  return {
    periodo_coberto: repo.cobertura,
    lojas: repo.lojas.map((l) => ({
      id: l.id,
      nome: l.nome,
      cidade: l.cidade,
      uf: l.uf,
      data_abertura: l.dataAbertura,
    })),
    produtos: repo.produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      categoria: p.categoria,
      preco_tabela: p.precoTabela,
    })),
    categorias,
    colunas_disponiveis: repo.colunas,
    dados_que_nao_existem: [
      "custo do produto (sem custo não há margem nem lucro)",
      "estoque",
      "metas de venda",
      "dados de clientes",
      "devoluções",
    ],
    definicoes: {
      faturamento: DEFINICAO_FATURAMENTO,
      desconto: "desconto_pct é fração do preço (0,20 = 20%), não valor em R$.",
      preco:
        "preco_unitario em vendas é sempre o preço de tabela; o preço praticado é preço × (1 − desconto).",
      loja_madura:
        "Loja aberta antes do início do período analisado. Comparações entre períodos usam só lojas maduras (mesmas lojas).",
    },
    eventos: [
      {
        evento: "Black Friday",
        periodo: BLACK_FRIDAY,
        desconto_medio_pct: estatisticaDesconto(repo, true),
        desconto_medio_fora_pct: estatisticaDesconto(repo, false),
      },
      ...lojasNovas.map((l) => ({
        evento: `Abertura da ${l.nome} (${l.cidade})`,
        data: l.dataAbertura,
      })),
    ],
  };
}
