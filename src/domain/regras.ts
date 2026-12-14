/**
 * Regras de negócio. Tudo que é "definição" (o que é faturamento, o que é loja
 * madura, quando foi a Black Friday) mora aqui, num lugar só, para o agente e os
 * testes usarem a mesma régua.
 */
import type { DataISO, Loja, Mes, Periodo, TipoFaturamento, Venda } from "./tipos";

/**
 * Faturamento bruto: quantidade × preço unitário (o preço do arquivo é sempre o de
 * tabela, antes do desconto).
 */
export function faturamentoBruto(v: Pick<Venda, "quantidade" | "precoUnitario">): number {
  return v.quantidade * v.precoUnitario;
}

/**
 * Faturamento líquido (padrão do agente): o que a loja de fato recebeu,
 * quantidade × preço × (1 − desconto). O desconto é fração, não R$.
 */
export function faturamentoLiquido(
  v: Pick<Venda, "quantidade" | "precoUnitario" | "descontoPct">,
): number {
  return v.quantidade * v.precoUnitario * (1 - v.descontoPct);
}

export function faturamento(
  v: Pick<Venda, "quantidade" | "precoUnitario" | "descontoPct">,
  tipo: TipoFaturamento,
): number {
  return tipo === "bruto" ? faturamentoBruto(v) : faturamentoLiquido(v);
}

/** Semana de Black Friday de 2026 (segunda 23/11 a domingo 29/11). */
export const BLACK_FRIDAY: Periodo = { inicio: "2026-11-23", fim: "2026-11-29" };

export function ehBlackFriday(data: DataISO): boolean {
  return dentroDoPeriodo(data, BLACK_FRIDAY);
}

export function dentroDoPeriodo(data: DataISO, p: Periodo): boolean {
  return data >= p.inicio && data <= p.fim;
}

export function periodosSeSobrepoem(a: Periodo, b: Periodo): boolean {
  return a.inicio <= b.fim && b.inicio <= a.fim;
}

export function mesDe(data: DataISO): Mes {
  return data.slice(0, 7);
}

export function diasNoMes(mes: Mes): number {
  const [ano, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(ano, m, 0)).getUTCDate();
}

export function periodoDoMes(mes: Mes): Periodo {
  return { inicio: `${mes}-01`, fim: `${mes}-${String(diasNoMes(mes)).padStart(2, "0")}` };
}

/** Número de dias do intervalo fechado. */
export function diasNoPeriodo(p: Periodo): number {
  const ms = Date.parse(`${p.fim}T00:00:00Z`) - Date.parse(`${p.inicio}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/** Meses (AAAA-MM) que o período toca, em ordem. */
export function mesesDoPeriodo(p: Periodo): Mes[] {
  const meses: Mes[] = [];
  let atual = mesDe(p.inicio);
  const ultimo = mesDe(p.fim);
  while (atual <= ultimo) {
    meses.push(atual);
    const [ano, m] = atual.split("-").map(Number);
    atual = m === 12 ? `${ano + 1}-01` : `${ano}-${String(m + 1).padStart(2, "0")}`;
  }
  return meses;
}

/**
 * Loja madura em relação a um período: abriu ANTES do primeiro dia dele.
 * É a base de toda comparação "mesmas lojas" (like-for-like): uma loja nova cria
 * crescimento que não é crescimento.
 *
 * A comparação é estrita de propósito. A ACME Moinhos abriu em 01/09: ela vendeu
 * setembro inteiro, mas setembro é o mês de inauguração (rampa de vendas, sem
 * histórico anterior), então não entra num set→out "mesmas lojas".
 */
export function lojaMaduraEm(loja: Loja, p: Periodo): boolean {
  return loja.dataAbertura < p.inicio;
}

/** Loja inaugurada dentro do período, inclusive no primeiro dia. */
export function lojaAbriuDuranteOPeriodo(loja: Loja, p: Periodo): boolean {
  return loja.dataAbertura >= p.inicio && loja.dataAbertura <= p.fim;
}

/** Variação percentual; null quando a base é zero (não existe % sobre zero). */
export function variacaoPct(base: number, atual: number): number | null {
  if (base === 0) return null;
  return (atual / base - 1) * 100;
}

/** Normaliza texto para busca: sem acento, minúsculo, sem espaços repetidos. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Soma valores em R$ sem erro de ponto flutuante. Cada linha de venda tem no
 * máximo 4 casas (preço com 2 × desconto com 2), então somamos em inteiros de
 * 1/10.000 de real e arredondamos para centavos só no fim (meio para cima).
 * Sem isso, outubro da Paulista dá R$ 501.138,01 em vez de 501.138,02
 * (o valor exato é 501.138,015).
 */
export function somarReais(valores: Iterable<number>): number {
  let total = 0;
  for (const v of valores) total += Math.round(v * 10_000);
  return Math.round(total / 100) / 100;
}

export function arredondar(valor: number, casas = 2): number {
  const f = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * f) / f;
}
