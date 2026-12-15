/**
 * Comparação entre dois períodos ("qual categoria mais cresceu de setembro para
 * outubro"). Devolve sempre duas visões:
 *  - todas as lojas: o número "cru";
 *  - mesmas lojas: só lojas abertas desde o início dos dois períodos. É a visão
 *    padrão de varejo (like-for-like), porque loja nova vira "crescimento" falso.
 * Para cada grupo: variação absoluta, percentual e percentual por dia (setembro
 * tem 30 dias e outubro 31, o que sozinho vale ~3 p.p.).
 */
import type { Repositorio } from "../data/repositorio";
import { arredondar, diasNoPeriodo, lojaMaduraEm, somarReais, variacaoPct } from "../domain/regras";
import type { Periodo, VendaDetalhada } from "../domain/tipos";
import {
  type Dimensao,
  type FiltrosEntrada,
  type PeriodoEntrada,
  agrupar,
  avisosDeContexto,
  descreverFiltros,
  filtrarVendas,
  resolverFiltros,
  resolverPeriodo,
  valorDaDimensao,
} from "./comum";

export type Metrica = "faturamento_liquido" | "faturamento_bruto" | "unidades";

export interface ConsultaComparacao {
  base: PeriodoEntrada;
  comparacao: PeriodoEntrada;
  /** Dimensão de agrupamento; omitida = total geral. */
  agruparPor?: Exclude<Dimensao, "mes">;
  metrica?: Metrica;
  filtros?: FiltrosEntrada;
}

export interface LinhaComparacao {
  grupo: string;
  valor_base: number;
  valor_comparacao: number;
  variacao_abs: number;
  variacao_pct: number | null;
  variacao_pct_por_dia: number | null;
}

export interface VisaoComparacao {
  lojas_consideradas: string[];
  linhas: LinhaComparacao[];
  maior_variacao_pct: string | null;
  maior_variacao_abs: string | null;
}

export interface ResultadoComparacao {
  base: Periodo & { dias: number };
  comparacao: Periodo & { dias: number };
  metrica: Metrica;
  agrupado_por: string;
  filtros_aplicados: Record<string, string[]>;
  todas_as_lojas: VisaoComparacao;
  mesmas_lojas: VisaoComparacao & { lojas_excluidas: { loja: string; motivo: string }[] };
  avisos: string[];
}

export function compararPeriodos(repo: Repositorio, c: ConsultaComparacao): ResultadoComparacao {
  const base = resolverPeriodo(repo, c.base);
  const comp = resolverPeriodo(repo, c.comparacao);
  const filtros = resolverFiltros(repo, c.filtros);
  const metrica = c.metrica ?? "faturamento_liquido";
  const dim = c.agruparPor;

  const vendasBase = filtrarVendas(repo, base, filtros);
  const vendasComp = filtrarVendas(repo, comp, filtros);

  // Mesmas lojas = abertas antes do início do período mais antigo dos dois.
  const inicioMaisCedo = base.inicio < comp.inicio ? base.inicio : comp.inicio;
  const lojasMaduras = repo.lojas.filter((l) =>
    lojaMaduraEm(l, { inicio: inicioMaisCedo, fim: inicioMaisCedo }),
  );
  const idsMaduras = new Set(lojasMaduras.map((l) => l.id));
  const lojasExcluidas = repo.lojas
    .filter((l) => !idsMaduras.has(l.id))
    .map((l) => ({
      loja: `${l.nome} (${l.cidade})`,
      motivo: `abriu em ${l.dataAbertura}; só conta como loja madura quem abriu antes de ${inicioMaisCedo}`,
    }));

  const visao = (filtro: (v: VendaDetalhada) => boolean, lojas: string[]): VisaoComparacao => {
    const linhas = montarLinhas(
      vendasBase.filter(filtro),
      vendasComp.filter(filtro),
      dim,
      metrica,
      diasNoPeriodo(base),
      diasNoPeriodo(comp),
    );
    return {
      lojas_consideradas: lojas,
      linhas,
      maior_variacao_pct: lider(linhas, "variacao_pct"),
      maior_variacao_abs: lider(linhas, "variacao_abs"),
    };
  };

  const nomesLojasComVenda = [...new Set([...vendasBase, ...vendasComp].map((v) => v.loja.nome))];

  const avisos = [
    ...new Set([
      ...avisosDeContexto(repo, base, filtros),
      ...avisosDeContexto(repo, comp, filtros),
    ]),
  ];
  if (lojasExcluidas.length > 0) {
    avisos.push(
      "Use a visão mesmas_lojas como resposta principal de crescimento; a visão todas_as_lojas mistura o efeito de loja nova.",
    );
    for (const l of lojasExcluidas) {
      avisos.push(
        `Cite na resposta: a ${l.loja} ficou fora da comparação de mesmas lojas (${l.motivo}).`,
      );
    }
  }

  return {
    base: { ...base, dias: diasNoPeriodo(base) },
    comparacao: { ...comp, dias: diasNoPeriodo(comp) },
    metrica,
    agrupado_por: dim ?? "total",
    filtros_aplicados: descreverFiltros(filtros),
    todas_as_lojas: visao(() => true, nomesLojasComVenda),
    mesmas_lojas: {
      ...visao(
        (v) => idsMaduras.has(v.idLoja),
        nomesLojasComVenda.filter((n) => lojasMaduras.some((l) => l.nome === n)),
      ),
      lojas_excluidas: lojasExcluidas,
    },
    avisos,
  };
}

function montarLinhas(
  base: VendaDetalhada[],
  comp: VendaDetalhada[],
  dim: Exclude<Dimensao, "mes"> | undefined,
  metrica: Metrica,
  diasBase: number,
  diasComp: number,
): LinhaComparacao[] {
  const chave = (v: VendaDetalhada) => (dim ? valorDaDimensao(v, dim) : "total");
  const valor = (vs: VendaDetalhada[]) =>
    metrica === "unidades"
      ? vs.reduce((s, v) => s + v.quantidade, 0)
      : somarReais(
          vs.map((v) =>
            metrica === "faturamento_bruto" ? v.faturamentoBruto : v.faturamentoLiquido,
          ),
        );
  const gb = agrupar(base, chave);
  const gc = agrupar(comp, chave);
  const grupos = [...new Set([...gb.keys(), ...gc.keys()])];

  const linhas = grupos.map((g): LinhaComparacao => {
    const vb = valor(gb.get(g) ?? []);
    const vc = valor(gc.get(g) ?? []);
    const pct = variacaoPct(vb, vc);
    const pctDia = variacaoPct(vb / diasBase, vc / diasComp);
    return {
      grupo: g,
      valor_base: arredondar(vb),
      valor_comparacao: arredondar(vc),
      variacao_abs: arredondar(vc - vb),
      variacao_pct: pct === null ? null : arredondar(pct, 1),
      variacao_pct_por_dia: pctDia === null ? null : arredondar(pctDia, 1),
    };
  });
  return linhas.sort((a, b) => (b.variacao_pct ?? -Infinity) - (a.variacao_pct ?? -Infinity));
}

function lider(linhas: LinhaComparacao[], campo: "variacao_pct" | "variacao_abs"): string | null {
  let melhor: LinhaComparacao | undefined;
  for (const l of linhas) {
    if (l[campo] === null) continue;
    if (!melhor || (l[campo] as number) > (melhor[campo] as number)) melhor = l;
  }
  return melhor?.grupo ?? null;
}
