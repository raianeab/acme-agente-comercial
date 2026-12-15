/**
 * Consulta agregada de vendas: faturamento e unidades por período, com filtros e
 * agrupamento. Cobre "qual loja faturou mais em outubro" e "quantas unidades do
 * produto X na cidade Y em novembro".
 */
import type { Repositorio } from "../data/repositorio";
import { BLACK_FRIDAY, arredondar, dentroDoPeriodo, periodosSeSobrepoem } from "../domain/regras";
import {
  type Dimensao,
  type FiltrosEntrada,
  type PeriodoEntrada,
  type Totais,
  agrupar,
  avisosDeContexto,
  descreverFiltros,
  filtrarVendas,
  resolverFiltros,
  resolverPeriodo,
  somar,
  valorDaDimensao,
} from "./comum";

export type OrdenarPor = "faturamento_liquido" | "faturamento_bruto" | "unidades";

export interface ConsultaVendas {
  periodo?: PeriodoEntrada;
  filtros?: FiltrosEntrada;
  /** Até duas dimensões. Vazio = um total só. */
  agruparPor?: Dimensao[];
  ordenarPor?: OrdenarPor;
  /**
   * Separa cada linha em "semana de Black Friday" e "resto do período".
   * Padrão: liga sozinho quando o período inclui a Black Friday.
   */
  separarBlackFriday?: boolean;
  limite?: number;
}

export interface LinhaVendas extends Totais {
  grupo: Record<string, string>;
  participacao_no_faturamento_pct: number;
  black_friday?: Totais;
  fora_da_black_friday?: Totais;
}

export interface ResultadoVendas {
  periodo: { inicio: string; fim: string };
  definicao_faturamento: string;
  filtros_aplicados: Record<string, string[]>;
  agrupado_por: Dimensao[];
  ordenado_por: OrdenarPor;
  linhas: LinhaVendas[];
  linhas_omitidas: number;
  total: Totais;
  avisos: string[];
}

export const DEFINICAO_FATURAMENTO =
  "faturamento_liquido = quantidade × preço unitário × (1 − desconto). faturamento_bruto = quantidade × preço unitário (preço de tabela, antes do desconto).";

export function consultarVendas(repo: Repositorio, c: ConsultaVendas = {}): ResultadoVendas {
  const periodo = resolverPeriodo(repo, c.periodo);
  const filtros = resolverFiltros(repo, c.filtros);
  const dimensoes = [...new Set(c.agruparPor ?? [])].slice(0, 2);
  const ordenarPor = c.ordenarPor ?? "faturamento_liquido";
  const vendas = filtrarVendas(repo, periodo, filtros);
  const total = somar(vendas);
  const separarBlackFriday = c.separarBlackFriday ?? periodosSeSobrepoem(periodo, BLACK_FRIDAY);

  const grupos = agrupar(vendas, (v) => dimensoes.map((d) => valorDaDimensao(v, d)).join(" | "));
  let linhas: LinhaVendas[] = [...grupos.values()].map((vs) => {
    const linha: LinhaVendas = {
      grupo: Object.fromEntries(dimensoes.map((d) => [d, valorDaDimensao(vs[0], d)])),
      ...somar(vs),
      participacao_no_faturamento_pct:
        total.faturamento_liquido === 0
          ? 0
          : arredondar((somar(vs).faturamento_liquido / total.faturamento_liquido) * 100, 1),
    };
    if (separarBlackFriday) {
      linha.black_friday = somar(vs.filter((v) => dentroDoPeriodo(v.data, BLACK_FRIDAY)));
      linha.fora_da_black_friday = somar(vs.filter((v) => !dentroDoPeriodo(v.data, BLACK_FRIDAY)));
    }
    return linha;
  });

  linhas.sort((a, b) =>
    dimensoes[0] === "mes" ? a.grupo.mes.localeCompare(b.grupo.mes) : b[ordenarPor] - a[ordenarPor],
  );
  const limite = c.limite ?? 50;
  const omitidas = Math.max(0, linhas.length - limite);
  linhas = linhas.slice(0, limite);

  const avisos = avisosDeContexto(repo, periodo, filtros);
  if (vendas.length === 0) avisos.push("Nenhuma venda encontrada com esses filtros e período.");
  if (separarBlackFriday && vendas.length > 0) {
    const naSemana = somar(vendas.filter((v) => dentroDoPeriodo(v.data, BLACK_FRIDAY)));
    avisos.push(
      `Cite na resposta: do total de ${total.unidades} unidades, ${naSemana.unidades} foram vendidas na ` +
        `semana de Black Friday e ${total.unidades - naSemana.unidades} no resto do período.`,
    );
  }

  return {
    periodo,
    definicao_faturamento: DEFINICAO_FATURAMENTO,
    filtros_aplicados: descreverFiltros(filtros),
    agrupado_por: dimensoes,
    ordenado_por: ordenarPor,
    linhas,
    linhas_omitidas: omitidas,
    total,
    avisos,
  };
}
