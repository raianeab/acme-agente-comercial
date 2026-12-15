/**
 * Peças compartilhadas pelos services: interpretar período, resolver nomes
 * escritos pelo usuário ("curitiba", "cadeira flex") para entidades do cadastro,
 * filtrar vendas e gerar avisos de contexto (Black Friday, loja nova).
 */
import type { Repositorio } from "../data/repositorio";
import {
  BLACK_FRIDAY,
  arredondar,
  dentroDoPeriodo,
  lojaAbriuDuranteOPeriodo,
  normalizar,
  periodoDoMes,
  periodosSeSobrepoem,
  somarReais,
} from "../domain/regras";
import type { Loja, Periodo, Produto, VendaDetalhada } from "../domain/tipos";

/** Erro de entrada que o modelo deve ler e corrigir (nome não encontrado, período inválido). */
export class ErroDeConsulta extends Error {
  override name = "ErroDeConsulta";
}

export type Dimensao = "loja" | "cidade" | "categoria" | "produto" | "mes";

export interface PeriodoEntrada {
  /** Mês inteiro, AAAA-MM. */
  mes?: string;
  /** Data inicial, AAAA-MM-DD (inclusive). */
  inicio?: string;
  /** Data final, AAAA-MM-DD (inclusive). */
  fim?: string;
}

export interface FiltrosEntrada {
  lojas?: string[];
  cidades?: string[];
  categorias?: string[];
  produtos?: string[];
}

export interface FiltrosResolvidos {
  lojas?: Loja[];
  cidades?: string[];
  categorias?: string[];
  produtos?: Produto[];
}

// ---------------------------------------------------------------- período

export function resolverPeriodo(repo: Repositorio, entrada?: PeriodoEntrada): Periodo {
  if (entrada?.mes) {
    if (!/^\d{4}-\d{2}$/.test(entrada.mes)) {
      throw new ErroDeConsulta(`Mês "${entrada.mes}" inválido. Use AAAA-MM, por exemplo 2026-10.`);
    }
    return periodoDoMes(entrada.mes);
  }
  const inicio = entrada?.inicio ?? repo.cobertura.inicio;
  const fim = entrada?.fim ?? repo.cobertura.fim;
  for (const d of [inicio, fim]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      throw new ErroDeConsulta(`Data "${d}" inválida. Use AAAA-MM-DD.`);
    }
  }
  if (inicio > fim) {
    throw new ErroDeConsulta(`Período invertido: início ${inicio} depois do fim ${fim}.`);
  }
  return { inicio, fim };
}

// ---------------------------------------------------------------- nomes → entidades

function casar<T>(termo: string, itens: readonly T[], chaves: (t: T) => string[]): T[] {
  const alvo = normalizar(termo);
  const exatos = itens.filter((i) => chaves(i).some((k) => normalizar(k) === alvo));
  if (exatos.length > 0) return exatos;
  const parciais = itens.filter((i) => chaves(i).some((k) => normalizar(k).includes(alvo)));
  if (parciais.length > 0) return parciais;
  // Todas as palavras do termo aparecem no nome ("cadeira flex" → "Cadeira Escritório Flex").
  const palavras = alvo.split(" ").filter(Boolean);
  return itens.filter((i) =>
    chaves(i).some((k) => palavras.every((p) => normalizar(k).includes(p))),
  );
}

function resolverUm<T>(
  termo: string,
  itens: readonly T[],
  chaves: (t: T) => string[],
  rotulo: string,
  nome: (t: T) => string,
  permitirVarios: boolean,
): T[] {
  const achados = casar(termo, itens, chaves);
  if (achados.length === 0) {
    throw new ErroDeConsulta(
      `Não encontrei ${rotulo} "${termo}". Opções: ${itens.map(nome).join("; ")}.`,
    );
  }
  if (achados.length > 1 && !permitirVarios) {
    throw new ErroDeConsulta(
      `"${termo}" é ambíguo para ${rotulo}: ${achados.map(nome).join("; ")}. Escolha um.`,
    );
  }
  return achados;
}

export function resolverFiltros(repo: Repositorio, f?: FiltrosEntrada): FiltrosResolvidos {
  const r: FiltrosResolvidos = {};
  if (f?.lojas?.length) {
    r.lojas = unicos(
      f.lojas.flatMap((t) =>
        resolverUm(
          t,
          repo.lojas,
          (l) => [l.id, l.nome, l.nome.replace(/^ACME /i, ""), l.cidade],
          "a loja",
          (l) => `${l.nome} (${l.cidade})`,
          false,
        ),
      ),
    );
  }
  if (f?.cidades?.length) {
    const cidades = unicos(repo.lojas.map((l) => l.cidade));
    r.cidades = unicos(
      f.cidades.flatMap((t) =>
        resolverUm(
          t,
          cidades,
          (c) => [c],
          "a cidade",
          (c) => c,
          false,
        ),
      ),
    );
  }
  if (f?.categorias?.length) {
    const categorias = unicos(repo.produtos.map((p) => p.categoria));
    r.categorias = unicos(
      f.categorias.flatMap((t) =>
        resolverUm(
          t,
          categorias,
          (c) => [c],
          "a categoria",
          (c) => c,
          false,
        ),
      ),
    );
  }
  if (f?.produtos?.length) {
    r.produtos = unicos(
      f.produtos.flatMap((t) =>
        resolverUm(
          t,
          repo.produtos,
          (p) => [p.id, p.nome],
          "o produto",
          (p) => p.nome,
          false,
        ),
      ),
    );
  }
  return r;
}

export function descreverFiltros(f: FiltrosResolvidos): Record<string, string[]> {
  const d: Record<string, string[]> = {};
  if (f.lojas) d.lojas = f.lojas.map((l) => `${l.nome} (${l.cidade})`);
  if (f.cidades) d.cidades = f.cidades;
  if (f.categorias) d.categorias = f.categorias;
  if (f.produtos) d.produtos = f.produtos.map((p) => p.nome);
  return d;
}

export function lojaPassaNoFiltro(loja: Loja, f: FiltrosResolvidos): boolean {
  if (f.lojas && !f.lojas.some((l) => l.id === loja.id)) return false;
  if (f.cidades && !f.cidades.includes(loja.cidade)) return false;
  return true;
}

export function filtrarVendas(
  repo: Repositorio,
  periodo: Periodo,
  f: FiltrosResolvidos,
): VendaDetalhada[] {
  return repo.vendas.filter(
    (v) =>
      dentroDoPeriodo(v.data, periodo) &&
      lojaPassaNoFiltro(v.loja, f) &&
      (!f.categorias || f.categorias.includes(v.produto.categoria)) &&
      (!f.produtos || f.produtos.some((p) => p.id === v.idProduto)),
  );
}

// ---------------------------------------------------------------- avisos

/**
 * Avisos que o agente deve repassar quando mudam a leitura do número:
 * Black Friday dentro do período, loja aberta no meio dele, período sem dados.
 */
export function avisosDeContexto(
  repo: Repositorio,
  periodo: Periodo,
  f: FiltrosResolvidos,
): string[] {
  const avisos: string[] = [];
  const { inicio, fim } = repo.cobertura;

  if (periodo.fim < inicio || periodo.inicio > fim) {
    avisos.push(`Não há vendas no período pedido. Os dados cobrem de ${inicio} a ${fim}.`);
    return avisos;
  }
  if (periodo.inicio < inicio || periodo.fim > fim) {
    avisos.push(
      `O período pedido passa dos limites dos dados (${inicio} a ${fim}); só a parte coberta foi somada.`,
    );
  }

  if (periodosSeSobrepoem(periodo, BLACK_FRIDAY)) {
    const bf = estatisticaDesconto(repo, true);
    const resto = estatisticaDesconto(repo, false);
    avisos.push(
      `O período inclui a semana de Black Friday (${BLACK_FRIDAY.inicio} a ${BLACK_FRIDAY.fim}): ` +
        `desconto médio de ${bf}% nas vendas dessa semana, contra ${resto}% no resto do período, e volume bem acima do normal. ` +
        `Números de novembro não são comparáveis direto com outros meses.`,
    );
  }

  for (const loja of repo.lojas) {
    if (!lojaPassaNoFiltro(loja, f)) continue;
    if (lojaAbriuDuranteOPeriodo(loja, periodo)) {
      avisos.push(
        `${loja.nome} (${loja.cidade}) abriu em ${loja.dataAbertura}, dentro do período (mês de inauguração): não é comparável com lojas antigas.`,
      );
    } else if (loja.dataAbertura > periodo.fim) {
      avisos.push(
        `${loja.nome} (${loja.cidade}) só abriu em ${loja.dataAbertura}: não tem vendas nesse período.`,
      );
    }
  }
  return avisos;
}

/** Desconto médio (% simples por linha de venda), dentro ou fora da Black Friday. */
export function estatisticaDesconto(repo: Repositorio, naBlackFriday: boolean): number {
  const linhas = repo.vendas.filter((v) => dentroDoPeriodo(v.data, BLACK_FRIDAY) === naBlackFriday);
  if (linhas.length === 0) return 0;
  const media = linhas.reduce((s, v) => s + v.descontoPct, 0) / linhas.length;
  return arredondar(media * 100, 1);
}

// ---------------------------------------------------------------- agregação

export interface Totais {
  faturamento_liquido: number;
  faturamento_bruto: number;
  desconto_concedido: number;
  unidades: number;
  numero_vendas: number;
}

export function somar(vendas: readonly VendaDetalhada[]): Totais {
  const liquido = somarReais(vendas.map((v) => v.faturamentoLiquido));
  const bruto = somarReais(vendas.map((v) => v.faturamentoBruto));
  return {
    faturamento_liquido: liquido,
    faturamento_bruto: bruto,
    desconto_concedido: arredondar(bruto - liquido),
    unidades: vendas.reduce((s, v) => s + v.quantidade, 0),
    numero_vendas: vendas.length,
  };
}

export function valorDaDimensao(v: VendaDetalhada, d: Dimensao): string {
  switch (d) {
    case "loja":
      return v.loja.nome;
    case "cidade":
      return v.loja.cidade;
    case "categoria":
      return v.produto.categoria;
    case "produto":
      return v.produto.nome;
    case "mes":
      return v.mes;
  }
}

export function agrupar<T>(itens: readonly T[], chave: (t: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of itens) {
    const k = chave(item);
    const lista = grupos.get(k);
    if (lista) lista.push(item);
    else grupos.set(k, [item]);
  }
  return grupos;
}

function unicos<T>(itens: T[]): T[] {
  return [...new Set(itens)];
}
