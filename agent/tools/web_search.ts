// Desliga a busca na web nativa do Gemini (Google Search grounding).
// Ela não tem cota gratuita e dá "quota exceeded" logo na primeira pergunta.
// O agente só responde com os dados da ACME, então não precisa de busca.
import { disableTool } from "eve/tools";

export default disableTool();
