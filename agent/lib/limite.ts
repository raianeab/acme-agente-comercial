/**
 * Teto de chamadas de ferramenta por pergunta.
 *
 * As instruções pedem no máximo 3 chamadas; este é o limite duro, em código,
 * caso o modelo insista em explorar. Passado o teto, a ferramenta recusa e
 * manda o modelo responder com o que já tem. Isso deixa as respostas mais
 * estáveis e segura o custo no chat público.
 *
 * A contagem fica na memória do processo, por sessão e pergunta (turn). É uma
 * proteção, não contabilidade: se o processo reiniciar, a contagem recomeça.
 */
export const MAXIMO_CHAMADAS_POR_PERGUNTA = 5;

const contagem = new Map<string, number>();

interface ContextoDaChamada {
  session: { id: string; turn: { id: string } };
}

export function registrarChamada(ctx: ContextoDaChamada): void {
  const chave = `${ctx.session.id}:${ctx.session.turn.id}`;
  const total = (contagem.get(chave) ?? 0) + 1;
  if (contagem.size > 5_000) contagem.clear();
  contagem.set(chave, total);
  if (total > MAXIMO_CHAMADAS_POR_PERGUNTA) {
    throw new Error(
      `Limite de ${MAXIMO_CHAMADAS_POR_PERGUNTA} consultas por pergunta atingido. ` +
        "Não chame mais ferramentas: responda agora com os dados que você já tem e diga o que ficou faltando.",
    );
  }
}
