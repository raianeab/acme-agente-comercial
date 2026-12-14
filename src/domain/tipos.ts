/**
 * Tipos do domínio. Datas ficam como texto ISO ("2026-11-23") de propósito:
 * comparar strings ISO é exato e evita os erros de fuso horário de `new Date()`.
 */

/** Data no formato AAAA-MM-DD. */
export type DataISO = string;
/** Mês no formato AAAA-MM. */
export type Mes = string;

export interface Loja {
  id: string;
  nome: string;
  cidade: string;
  uf: string;
  dataAbertura: DataISO;
}

export interface Produto {
  id: string;
  nome: string;
  categoria: string;
  precoTabela: number;
}

/** Uma linha de vendas.csv, como está no arquivo. */
export interface Venda {
  id: string;
  data: DataISO;
  idLoja: string;
  idProduto: string;
  quantidade: number;
  precoUnitario: number;
  /** Fração de 0 a 1 (0,25 = 25%). Não é valor em R$. */
  descontoPct: number;
}

/** Venda já ligada à loja e ao produto, com os valores calculados uma vez. */
export interface VendaDetalhada extends Venda {
  mes: Mes;
  loja: Loja;
  produto: Produto;
  faturamentoBruto: number;
  faturamentoLiquido: number;
}

/** Intervalo fechado de datas [inicio, fim]. */
export interface Periodo {
  inicio: DataISO;
  fim: DataISO;
}

export type TipoFaturamento = "liquido" | "bruto";
