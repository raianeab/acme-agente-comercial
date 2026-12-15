/**
 * Tendência mensal por produto, para perguntas vagas como "qual produto está
 * indo mal". O critério é explícito e vai na resposta: variação entre o primeiro
 * e o último mês, só nas lojas abertas desde o primeiro mês (para a loja nova não
 * mascarar queda), com a variação até o mês anterior à Black Friday ao lado.
 */
import type { Repositorio } from "../data/repositorio";
import {
  BLACK_FRIDAY,
  arredondar,
  lojaMaduraEm,
  mesDe,
  mesesDoPeriodo,
  periodoDoMes,
  somarReais,
  variacaoPct,
} from "../domain/regras";
import type { Mes, VendaDetalhada } from "../domain/tipos";
import {
  type FiltrosEntrada,
  ErroDeConsulta,
  agrupar,
  descreverFiltros,
  filtrarVendas,
  resolverFiltros,
} from "./comum";

export interface ConsultaTendencia {
  mesInicial?: Mes;
  mesFinal?: Mes;
  metrica?: "unidades" | "faturamento_liquido";
  /** Padrão true: só lojas abertas desde o mês inicial. */
  apenasLojasMaduras?: boolean;
  filtros?: FiltrosEntrada;
  /** Inclui a série por loja de cada produto (útil com filtro de 1 produto). */
  detalharPorLoja?: boolean;
  limite?: number;
}

export interface TendenciaProduto {
  produto: string;
  categoria: string;
  serie: Record<Mes, number>;
  variacao_pct: number | null;
  variacao_pct_antes_da_black_friday: number | null;
  meses_seguidos_em_queda_no_fim: number;
  caiu_em_todos_os_meses: boolean;
  por_loja?: Record<string, Record<Mes, number>>;
}

export interface ResultadoTendencia {
  criterio: string;
  meses: Mes[];
  metrica: string;
  lojas_consideradas: string[];
  lojas_excluidas: string[];
  filtros_aplicados: Record<string, string[]>;
  produtos: TendenciaProduto[];
  avisos: string[];
}

export function tendenciaProdutos(
  repo: Repositorio,
  c: ConsultaTendencia = {},
): ResultadoTendencia {
  const mesInicial = c.mesInicial ?? mesDe(repo.cobertura.inicio);
  const mesFinal = c.mesFinal ?? mesDe(repo.cobertura.fim);
  for (const m of [mesInicial, mesFinal]) {
    if (!/^\d{4}-\d{2}$/.test(m)) throw new ErroDeConsulta(`Mês "${m}" inválido. Use AAAA-MM.`);
  }
  if (mesInicial >= mesFinal) {
    throw new ErroDeConsulta(
      "Tendência precisa de pelo menos dois meses (mês inicial antes do final).",
    );
  }
  const metrica = c.metrica ?? "unidades";
  const apenasMaduras = c.apenasLojasMaduras ?? true;
  const filtros = resolverFiltros(repo, c.filtros);
  const periodo = { inicio: periodoDoMes(mesInicial).inicio, fim: periodoDoMes(mesFinal).fim };
  const meses = mesesDoPeriodo(periodo);

  const lojasIncluidas = repo.lojas.filter((l) => !apenasMaduras || lojaMaduraEm(l, periodo));
  const idsIncluidas = new Set(lojasIncluidas.map((l) => l.id));
  const todas = filtrarVendas(repo, periodo, filtros);
  const vendas = todas.filter((v) => idsIncluidas.has(v.idLoja));

  const valor = (vs: VendaDetalhada[]) =>
    metrica === "unidades"
      ? vs.reduce((s, v) => s + v.quantidade, 0)
      : somarReais(vs.map((v) => v.faturamentoLiquido));
  const serieDe = (vs: VendaDetalhada[]): Record<Mes, number> => {
    const porMes = agrupar(vs, (v) => v.mes);
    return Object.fromEntries(meses.map((m) => [m, arredondar(valor(porMes.get(m) ?? []))]));
  };

  const mesBlackFriday = mesDe(BLACK_FRIDAY.inicio);
  const idxBf = meses.indexOf(mesBlackFriday);
  const mesAntesBf = idxBf > 0 ? meses[idxBf - 1] : undefined;

  const porProduto = agrupar(vendas, (v) => v.idProduto);
  const produtos: TendenciaProduto[] = [...porProduto.values()].map((vs) => {
    const serie = serieDe(vs);
    const valores = meses.map((m) => serie[m]);
    let quedas = 0;
    for (let i = valores.length - 1; i > 0 && valores[i] < valores[i - 1]; i--) quedas++;
    const pct = variacaoPct(valores[0], valores[valores.length - 1]);
    const pctAntes =
      mesAntesBf && mesAntesBf !== meses[0] ? variacaoPct(valores[0], serie[mesAntesBf]) : null;
    const item: TendenciaProduto = {
      produto: vs[0].produto.nome,
      categoria: vs[0].produto.categoria,
      serie,
      variacao_pct: pct === null ? null : arredondar(pct, 1),
      variacao_pct_antes_da_black_friday: pctAntes === null ? null : arredondar(pctAntes, 1),
      meses_seguidos_em_queda_no_fim: quedas,
      caiu_em_todos_os_meses: quedas === meses.length - 1,
    };
    if (c.detalharPorLoja) {
      const doProduto = todas.filter((v) => v.idProduto === vs[0].idProduto);
      item.por_loja = Object.fromEntries(
        [...agrupar(doProduto, (v) => v.loja.nome)].map(([loja, lv]) => [loja, serieDe(lv)]),
      );
    }
    return item;
  });
  produtos.sort((a, b) => (a.variacao_pct ?? Infinity) - (b.variacao_pct ?? Infinity));

  const excluidas = repo.lojas.filter((l) => !idsIncluidas.has(l.id));
  const avisos: string[] = [];
  if (idxBf >= 0) {
    avisos.push(
      `${mesBlackFriday} inclui a Black Friday (${BLACK_FRIDAY.inicio} a ${BLACK_FRIDAY.fim}), que infla as vendas. ` +
        "Veja também variacao_pct_antes_da_black_friday. Produto que cai até em novembro tem queda real forte.",
    );
  }
  if (!apenasMaduras && repo.lojas.some((l) => !lojaMaduraEm(l, periodo))) {
    avisos.push(
      "Inclui loja que abriu durante o período, o que puxa as séries para cima nos meses seguintes.",
    );
  }

  return {
    criterio:
      `Variação de ${metrica === "unidades" ? "unidades vendidas" : "faturamento líquido"} de ${mesInicial} a ${mesFinal}` +
      (apenasMaduras ? ", só nas lojas abertas desde o início do período" : ", em todas as lojas") +
      ". Ordenado da maior queda para o maior crescimento.",
    meses,
    metrica,
    lojas_consideradas: lojasIncluidas.map((l) => `${l.nome} (${l.cidade})`),
    lojas_excluidas: excluidas.map((l) => `${l.nome} (${l.cidade}), aberta em ${l.dataAbertura}`),
    filtros_aplicados: descreverFiltros(filtros),
    produtos: produtos.slice(0, c.limite ?? 50),
    avisos,
  };
}
