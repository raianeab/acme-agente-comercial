import { eveChannel } from "eve/channels/eve";
import { localDev, none, placeholderAuth, vercelOidc } from "eve/channels/auth";

/**
 * Chat web da demonstração. Os dados são fictícios, então o chat pode ser
 * público, mas só quando ACME_CHAT_PUBLICO=1 estiver definido na Vercel:
 * assim ninguém gasta a cota do modelo por engano. O teto de custo por conversa
 * fica em agent/agent.ts (limits.sessionUsage).
 */
const chatPublico = process.env.ACME_CHAT_PUBLICO === "1";

export default eveChannel({
  auth: [
    // Deixa o TUI do eve e os deploys da Vercel falarem com o agente.
    vercelOidc(),
    // Aberto em localhost para `eve dev`; ignorado em produção.
    localDev(),
    // Em produção: público para a demo, ou bloqueado até configurar login.
    chatPublico ? none() : placeholderAuth(),
  ],
});
