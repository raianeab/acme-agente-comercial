/**
 * Leitor de CSV mínimo, com suporte a campos entre aspas
 * ("Tapete Sala 2x2,5 Cru" tem vírgula no nome). Sem dependência externa.
 */
export function lerCsv(texto: string): Record<string, string>[] {
  const linhas = dividirRegistros(texto.replace(/^﻿/, ""));
  if (linhas.length === 0) return [];
  const [cabecalho, ...registros] = linhas;
  return registros
    .filter((campos) => !(campos.length === 1 && campos[0] === ""))
    .map((campos, i) => {
      if (campos.length !== cabecalho.length) {
        throw new Error(
          `CSV inválido na linha ${i + 2}: esperava ${cabecalho.length} campos, veio ${campos.length}.`,
        );
      }
      return Object.fromEntries(cabecalho.map((col, j) => [col.trim(), campos[j]]));
    });
}

function dividirRegistros(texto: string): string[][] {
  const registros: string[][] = [];
  let campos: string[] = [];
  let campo = "";
  let entreAspas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreAspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        entreAspas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      entreAspas = true;
    } else if (c === ",") {
      campos.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      campos.push(campo);
      registros.push(campos);
      campos = [];
      campo = "";
    } else {
      campo += c;
    }
  }
  if (campo !== "" || campos.length > 0) {
    campos.push(campo);
    registros.push(campos);
  }
  return registros;
}
