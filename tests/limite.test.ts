import { describe, expect, it } from "vitest";
import { MAXIMO_CHAMADAS_POR_PERGUNTA, registrarChamada } from "../agent/lib/limite";

describe("teto de consultas por pergunta", () => {
  const ctx = (turno: string) => ({ session: { id: "sessao-teste", turn: { id: turno } } });

  it("aceita até o máximo e recusa a próxima, mandando responder com o que tem", () => {
    for (let i = 0; i < MAXIMO_CHAMADAS_POR_PERGUNTA; i++) registrarChamada(ctx("t1"));
    expect(() => registrarChamada(ctx("t1"))).toThrow(/responda agora/);
  });

  it("zera a contagem na pergunta seguinte", () => {
    expect(() => registrarChamada(ctx("t2"))).not.toThrow();
  });
});
